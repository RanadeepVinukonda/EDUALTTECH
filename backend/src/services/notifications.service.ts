import { prisma } from "../lib/prisma.js";
import { emailService, escapeHtml, layout } from "../lib/email.js";
import { config } from "../config/env.js";
import { getRuntimeStore } from "../config/runtime.js";
import { logger } from "../utils/logger.js";
import { formatDateTime } from "../lib/time.js";

export type NotificationEventType =
  | "course.enrolled"
  | "payment.succeeded"
  | "payment.failed"
  | "application.submitted"
  | "application.reviewed"
  | "meeting.requested"
  | "meeting.scheduled"
  | "class.scheduled"
  | "class.updated"
  | "class.reminder"
  | "announcement.published"
  | "mentor.replied"
  | "mentor.assigned"
  | "submission.received"
  | "submission.evaluated"
  | "course.approved"
  | "course.changes_requested"
  | "course.completed"
  | "one_on_one.booked"
  | "admin.alert";

export interface NotificationRecipientTarget {
  userId?: string;
  email?: string;
  firstName?: string | null;
}

export interface DispatchNotificationInput {
  eventType: NotificationEventType;
  recipients: NotificationRecipientTarget[];
  senderId?: string | null;
  courseId?: string | null;
  title: string;
  body: string;
  actionUrl?: string;
  emailSubject?: string;
  emailTitle?: string;
  emailIntroHtml?: string;
  emailCtaLabel?: string;
  sendInApp?: boolean;
  sendEmail?: boolean;
  /** Optional unique prefix to prevent duplicate dispatches across retries or cron ticks. */
  idempotencyScope?: string;
}

export interface NotificationPreferenceShape {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  classReminders: boolean;
  paymentEmails: boolean;
  applicationEmails: boolean;
  marketingEmails: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferenceShape = {
  inAppEnabled: true,
  emailEnabled: true,
  classReminders: true,
  paymentEmails: true,
  applicationEmails: true,
  marketingEmails: false,
};

export function emailAllowedByPreferences(
  eventType: NotificationEventType,
  pref: NotificationPreferenceShape,
): boolean {
  if (!pref.emailEnabled) return false;
  switch (eventType) {
    case "class.reminder":
    case "class.scheduled":
    case "meeting.scheduled":
      return pref.classReminders;
    case "payment.succeeded":
    case "payment.failed":
      return pref.paymentEmails;
    case "application.submitted":
    case "application.reviewed":
      return pref.applicationEmails;
    case "announcement.published":
      return pref.emailEnabled;
    default:
      return pref.emailEnabled;
  }
}

function buildDeliveryKey(eventType: NotificationEventType, email: string, scope?: string): string {
  const cleanEmail = email.toLowerCase().trim();
  if (scope) return `${eventType}:${scope}:${cleanEmail}`;
  return `${eventType}:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 8)}:${cleanEmail}`;
}

async function deliverRecordNow(deliveryId: string): Promise<void> {
  const row = await prisma.notificationDelivery.findUnique({ where: { id: deliveryId } });
  if (!row || row.status === "SENT" || row.status === "SKIPPED") return;

  const payload = (row.payload ?? {}) as {
    subject?: string;
    html?: string;
  };
  if (!payload.subject || !payload.html) {
    await prisma.notificationDelivery.update({
      where: { id: row.id },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastError: "Missing email subject or html payload",
      },
    });
    return;
  }

  const res = await emailService.send({
    to: row.recipientEmail,
    subject: payload.subject,
    html: payload.html,
  });

  if (res.ok) {
    await prisma.notificationDelivery.update({
      where: { id: row.id },
      data: {
        status: "SENT",
        provider: res.provider,
        attempts: { increment: 1 },
        sentAt: new Date(),
        lastError: null,
      },
    });
    return;
  }

  if (res.status === "SKIPPED_UNCONFIGURED") {
    await prisma.notificationDelivery.update({
      where: { id: row.id },
      data: {
        status: "SKIPPED",
        provider: res.provider,
        attempts: { increment: 1 },
        lastError: res.error ?? "Email provider unconfigured",
      },
    });
    return;
  }

  await prisma.notificationDelivery.update({
    where: { id: row.id },
    data: {
      status: "FAILED",
      provider: res.provider,
      attempts: { increment: 1 },
      lastError: res.error ?? "Provider send failed",
    },
  });

  throw new Error(res.error ?? "Transient email delivery failure");
}

/**
 * Central event-driven dispatcher: persists in-app notifications, respects
 * user preferences, logs idempotent email deliveries, and offloads email
 * sending onto Cloudflare Queues (or waitUntil background fallback) so HTTP
 * routes stay fast and resilient.
 */
export async function dispatchNotificationEvent(input: DispatchNotificationInput): Promise<{
  inAppCount: number;
  queuedCount: number;
}> {
  if (input.recipients.length === 0) return { inAppCount: 0, queuedCount: 0 };

  const userIds = Array.from(new Set(input.recipients.map((r) => r.userId).filter((v): v is string => Boolean(v))));
  const [users, prefs] = await Promise.all([
    userIds.length > 0
      ? prisma.user.findMany({
          where: { id: { in: userIds }, deactivatedAt: null },
          select: { id: true, email: true, firstName: true },
        })
      : Promise.resolve([]),
    userIds.length > 0
      ? prisma.notificationPreference.findMany({ where: { userId: { in: userIds } } })
      : Promise.resolve([]),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const prefMap = new Map<string, NotificationPreferenceShape>(
    prefs.map((p) => [
      p.userId,
      {
        inAppEnabled: p.inAppEnabled,
        emailEnabled: p.emailEnabled,
        classReminders: p.classReminders,
        paymentEmails: p.paymentEmails,
        applicationEmails: p.applicationEmails,
        marketingEmails: p.marketingEmails,
      },
    ]),
  );

  const sendInApp = input.sendInApp ?? true;
  const sendEmail = input.sendEmail ?? true;

  const inAppRows: Array<{
    recipientId: string;
    senderId?: string;
    courseId?: string;
    title: string;
    body: string;
    eventType: string;
    actionUrl?: string;
  }> = [];

  const deliveryJobs: Array<{
    recipientId?: string;
    recipientEmail: string;
    idempotencyKey: string;
    subject: string;
    html: string;
  }> = [];

  const seenEmails = new Set<string>();
  const resolvedActionUrl = input.actionUrl
    ? input.actionUrl.startsWith("http")
      ? input.actionUrl
      : `${config.appBaseUrl}${input.actionUrl.startsWith("/") ? "" : "/"}${input.actionUrl}`
    : undefined;

  for (const target of input.recipients) {
    const user = target.userId ? userMap.get(target.userId) : undefined;
    const pref = (target.userId ? prefMap.get(target.userId) : undefined) ?? DEFAULT_NOTIFICATION_PREFERENCES;

    if (sendInApp && user && pref.inAppEnabled) {
      inAppRows.push({
        recipientId: user.id,
        ...(input.senderId ? { senderId: input.senderId } : {}),
        ...(input.courseId ? { courseId: input.courseId } : {}),
        title: input.title,
        body: input.body,
        eventType: input.eventType,
        ...(input.actionUrl ? { actionUrl: input.actionUrl } : {}),
      });
    }

    const email = (target.email || user?.email || "").trim().toLowerCase();
    if (sendEmail && email && !seenEmails.has(email) && emailAllowedByPreferences(input.eventType, pref)) {
      seenEmails.add(email);
      const idempotencyKey = buildDeliveryKey(input.eventType, email, input.idempotencyScope);
      const html = layout(
        input.emailTitle ?? input.title,
        input.emailIntroHtml ?? escapeHtml(input.body),
        input.emailCtaLabel ?? (resolvedActionUrl ? "Open dashboard" : undefined),
        resolvedActionUrl,
      );
      deliveryJobs.push({
        recipientId: user?.id,
        recipientEmail: email,
        idempotencyKey,
        subject: input.emailSubject ?? input.title,
        html,
      });
    }
  }

  let inAppCount = 0;
  if (inAppRows.length > 0) {
    await prisma.notification.createMany({ data: inAppRows }).catch((err) => {
      logger.error("notification in-app createMany failed", { eventType: input.eventType, err: String(err) });
    });
    inAppCount = inAppRows.length;
  }

  if (deliveryJobs.length === 0) {
    return { inAppCount, queuedCount: 0 };
  }

  const queue = getRuntimeStore()?.notificationQueue;
  const createdIds: string[] = [];

  for (const job of deliveryJobs) {
    try {
      const existing = await prisma.notificationDelivery.findUnique({
        where: { idempotencyKey: job.idempotencyKey },
        select: { id: true, status: true },
      });
      if (existing) continue;

      const created = await prisma.notificationDelivery.create({
        data: {
          recipientId: job.recipientId,
          recipientEmail: job.recipientEmail,
          eventType: input.eventType,
          channel: "EMAIL",
          status: queue ? "QUEUED" : "PENDING",
          idempotencyKey: job.idempotencyKey,
          payload: { subject: job.subject, html: job.html },
        },
        select: { id: true },
      });
      createdIds.push(created.id);
    } catch (err) {
      logger.warn("notification delivery record skipped", { key: job.idempotencyKey, err: String(err) });
    }
  }

  if (createdIds.length === 0) {
    return { inAppCount, queuedCount: 0 };
  }

  if (queue) {
    try {
      if (queue.sendBatch) {
        await queue.sendBatch(createdIds.map((deliveryId) => ({ body: { type: "email_delivery", deliveryId } })));
      } else {
        for (const deliveryId of createdIds) {
          await queue.send({ type: "email_delivery", deliveryId });
        }
      }
      return { inAppCount, queuedCount: createdIds.length };
    } catch (err) {
      logger.error("queue dispatch failed; falling back to inline waitUntil", { err: String(err) });
    }
  }

  const runDirect = async () => {
    for (const deliveryId of createdIds) {
      await deliverRecordNow(deliveryId).catch((err) => {
        logger.warn("background email dispatch failed", { deliveryId, err: String(err) });
      });
    }
  };

  const ctx = getRuntimeStore()?.executionCtx;
  if (ctx) {
    ctx.waitUntil(runDirect());
  } else {
    void runDirect();
  }

  return { inAppCount, queuedCount: createdIds.length };
}

export interface QueueNotificationMessage {
  type: "email_delivery";
  deliveryId: string;
}

export async function processNotificationQueueBatch(
  messages: Array<{ body: unknown; ack?: () => void; retry?: () => void }>,
): Promise<{ acked: number; retried: number }> {
  let acked = 0;
  let retried = 0;
  for (const msg of messages) {
    const payload = msg.body as Partial<QueueNotificationMessage> | null;
    if (!payload || payload.type !== "email_delivery" || !payload.deliveryId) {
      msg.ack?.();
      acked += 1;
      continue;
    }
    try {
      await deliverRecordNow(payload.deliveryId);
      msg.ack?.();
      acked += 1;
    } catch (err) {
      logger.warn("queue email delivery retrying", { deliveryId: payload.deliveryId, err: String(err) });
      msg.retry?.();
      retried += 1;
    }
  }
  return { acked, retried };
}

/**
 * Cron Trigger job (every 15 minutes): sends upcoming live session & mentor
 * interview reminders cleanly with per-meeting+user idempotency keys.
 */
export async function runScheduledNotificationJobs(): Promise<{
  meetingsProcessed: number;
  interviewsProcessed: number;
}> {
  const now = Date.now();
  const windowStart = new Date(now + 10 * 60_000);
  const windowEnd = new Date(now + 75 * 60_000);

  const upcomingMeetings = await prisma.liveMeeting.findMany({
    where: {
      scheduledAt: { gte: windowStart, lte: windowEnd },
    },
    select: {
      id: true,
      title: true,
      scheduledAt: true,
      courseId: true,
      course: { select: { slug: true, title: true } },
    },
    take: 50,
  });

  for (const meeting of upcomingMeetings) {
    const learners = await prisma.courseParticipant.findMany({
      where: { courseId: meeting.courseId, role: "LEARNER", status: "ACTIVE" },
      select: { userId: true, user: { select: { email: true, firstName: true } } },
    });
    if (learners.length === 0) continue;

    await dispatchNotificationEvent({
      eventType: "class.reminder",
      recipients: learners.map((l) => ({ userId: l.userId, email: l.user.email, firstName: l.user.firstName })),
      courseId: meeting.courseId,
      title: `Session reminder: ${meeting.title}`,
      body: `${meeting.title} in ${meeting.course.title} starts at ${formatDateTime(meeting.scheduledAt)}.`,
      actionUrl: `/dashboard/courses/${meeting.course.slug}/meetings`,
      emailSubject: `Upcoming live session: ${meeting.title}`,
      emailTitle: "Your live session starts soon",
      emailIntroHtml: `<strong>${escapeHtml(meeting.title)}</strong> in ${escapeHtml(meeting.course.title)} is scheduled for <strong>${escapeHtml(formatDateTime(meeting.scheduledAt))}</strong>.`,
      emailCtaLabel: "Join session hub",
      idempotencyScope: `meeting:${meeting.id}`,
    });
  }

  const upcomingInterviews = await prisma.mentorApplication.findMany({
    where: {
      status: "INTERVIEW_SCHEDULED",
      interviewAt: { gte: windowStart, lte: windowEnd },
    },
    select: {
      id: true,
      userId: true,
      courseId: true,
      interviewAt: true,
      interviewUrl: true,
      course: { select: { title: true } },
      user: { select: { email: true, firstName: true } },
    },
    take: 50,
  });

  for (const app of upcomingInterviews) {
    await dispatchNotificationEvent({
      eventType: "class.reminder",
      recipients: [{ userId: app.userId, email: app.user.email, firstName: app.user.firstName }],
      courseId: app.courseId,
      title: `Interview reminder: ${app.course.title}`,
      body: `Your mentor interview for ${app.course.title} starts ${app.interviewAt ? `at ${formatDateTime(app.interviewAt)}` : "soon"}.`,
      actionUrl: app.interviewUrl || `/dashboard/mentor/applications/${app.id}`,
      emailSubject: `Mentor interview starting soon - ${app.course.title}`,
      emailTitle: "Mentor interview reminder",
      emailIntroHtml: `Your mentor evaluation interview for <strong>${escapeHtml(app.course.title)}</strong> is scheduled${
        app.interviewAt ? ` for <strong>${escapeHtml(formatDateTime(app.interviewAt))}</strong>` : " shortly"
      }.`,
      emailCtaLabel: app.interviewUrl ? "Join interview" : "Open application",
      idempotencyScope: `interview:${app.id}`,
    });
  }

  return {
    meetingsProcessed: upcomingMeetings.length,
    interviewsProcessed: upcomingInterviews.length,
  };
}
