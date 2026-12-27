import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { config } from "../../config/env.js";
import { uploadPrivate, signedUrl, assertUploadable, contentTypeFor, removePrivate } from "../../lib/storage.js";
import { escapeHtml } from "../../lib/email.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";
import { trackBusinessEvent } from "../../services/analytics.service.js";
import { audit } from "../../lib/audit.js";
import { formatDateTime } from "../../lib/time.js";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";

const router = Router();

const includeFull = {
  user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true, mobile: true } },
  course: { select: { id: true, slug: true, title: true, category: true, type: true, status: true, thumbnailUrl: true } },
} as const;

const fileMeta = z.object({
  name: z.string().min(1).max(200),
  type: z.string().regex(/^(application|image|text)\/[\w.+-]+$/),
  data: z.string().min(16), // base64
});

// ── Submit application ─────────────────────────────────────────────

router.post(
  "/",
  requireAuth,
  validate({
    body: z.object({
      courseId: z.string().min(1),
      qualification: z.string().trim().min(10).max(3000),
      message: z.string().trim().max(3000).nullable().optional(),
      resume: fileMeta.optional(),
      useProfileResume: z.boolean().optional(),
    }),
  }),
  async (req, res) => {
    const input = body<{
      courseId: string;
      qualification: string;
      message?: string | null;
      resume?: z.infer<typeof fileMeta>;
      useProfileResume?: boolean;
    }>(req);
    const userId = req.user!.id;

    const course = await prisma.course.findUnique({ where: { id: input.courseId } });
    if (!course || course.status !== "PUBLISHED") throw ApiError.notFound("Course not found");

    const existingParticipant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId: input.courseId, userId } },
      select: { role: true },
    });
    if (existingParticipant) throw ApiError.conflict("You are already part of this course", "ALREADY_PARTICIPANT");

    const open = await prisma.mentorApplication.findFirst({
      where: { courseId: input.courseId, userId, status: { notIn: ["REJECTED"] } },
      select: { id: true, status: true },
    });
    if (open) throw ApiError.conflict("You already have an application for this course", "APPLICATION_EXISTS");

    let resumePath: string;
    if (input.useProfileResume) {
      const profile = await prisma.user.findUnique({
        where: { id: userId },
        select: { resumePath: true },
      });
      if (!profile?.resumePath) {
        throw ApiError.badRequest("Upload a resume in your profile first", "RESUME_MISSING");
      }
      resumePath = profile.resumePath;
    } else if (input.resume) {
      const bytes = Buffer.from(input.resume.data, "base64");
      assertUploadable(input.resume.name, bytes.length);
      resumePath = await uploadPrivate(
        `applications/${input.courseId}`,
        input.resume.name,
        bytes,
        contentTypeFor(input.resume.name),
      );
    } else {
      throw ApiError.badRequest("Attach a resume or use the one in your profile");
    }

    const application = await prisma.mentorApplication.create({
      data: {
        userId,
        courseId: input.courseId,
        qualification: input.qualification,
        message: input.message ?? null,
        resumePath,
      },
      include: includeFull,
    }).catch(async (err: unknown) => {
      // The upload already landed; don't leave an orphan private object when
      // the application row is rejected (duplicate, FK, etc.).
      if (!input.useProfileResume && input.resume) {
        await removePrivate(resumePath).catch(() => undefined);
      }
      throw err;
    });

    audit(userId, "application.submitted", "mentorApplication", application.id, { courseId: input.courseId });

    const admins = await prisma.user.findMany({ where: { role: "ADMIN", deactivatedAt: null }, select: { id: true, email: true } });
    await Promise.all([
      trackBusinessEvent({ eventName: "application_submit", courseId: application.courseId, userId }),
      dispatchNotificationEvent({
        eventType: "application.submitted",
        recipients: [{ userId }],
        courseId: application.courseId,
        title: "Mentor application received",
        body: `Your mentor application for ${application.course.title} has been submitted for review.`,
        actionUrl: `/dashboard/mentor/applications/${application.id}`,
        emailSubject: `Mentor application received - ${application.course.title}`,
        emailTitle: "Application received",
        emailIntroHtml: `Thanks for applying to mentor <strong>${escapeHtml(application.course.title)}</strong>. Our team will review your profile shortly.`,
        emailCtaLabel: "View application",
        idempotencyScope: `app-submit:${application.id}`,
      }),
      admins.length > 0
        ? dispatchNotificationEvent({
            eventType: "admin.alert",
            recipients: admins.map((a) => ({ userId: a.id, email: a.email })),
            senderId: userId,
            courseId: application.courseId,
            title: "New mentor application",
            body: `${application.user.firstName} ${application.user.lastName} applied to mentor ${application.course.title}.`,
            actionUrl: "/dashboard/admin/applications",
            emailSubject: `New mentor application: ${application.course.title}`,
            idempotencyScope: `admin-app-submit:${application.id}`,
          })
        : Promise.resolve(),
    ]);

    res.status(201).json({ success: true, data: { application } });
  },
);

router.get("/mine", requireAuth, async (req, res) => {
  const applications = await prisma.mentorApplication.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    include: includeFull,
  });
  res.json({ success: true, data: { applications } });
});

router.get("/:id", requireAuth, async (req, res) => {
  const application = await prisma.mentorApplication.findUnique({ where: { id: req.params.id }, include: includeFull });
  if (!application) throw ApiError.notFound("Application not found");
  if (application.userId !== req.user!.id && req.user!.role !== "ADMIN") {
    throw ApiError.forbidden("Not your application");
  }
  res.json({ success: true, data: { application } });
});

// ── Admin queue ────────────────────────────────────────────────────

router.get("/", requireAuth, requireRole("ADMIN"), validate({ query: z.object({
  status: z.enum(["SUBMITTED", "UNDER_REVIEW", "INTERVIEW_SCHEDULED", "ACCEPTED", "REJECTED"]).optional(),
  courseId: z.string().optional(),
  courseType: z.enum(["EDUCATION", "ALTERNATIVE_EDUCATION"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}) }), async (req, res) => {
  const { status, courseId, courseType, page, limit } = req.query as unknown as {
    status?: string; courseId?: string; courseType?: string; page: number; limit: number;
  };
  const where = {
    ...(status ? { status: status as never } : {}),
    ...(courseId ? { courseId } : {}),
    ...(courseType ? { course: { type: courseType as never } } : {}),
  };

  const [total, applications] = await Promise.all([
    prisma.mentorApplication.count({ where }),
    prisma.mentorApplication.findMany({
      where,
      orderBy: [{ course: { title: "asc" } }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      include: includeFull,
    }),
  ]);
  res.json({ success: true, data: { applications, total, page, limit, hasMore: page * limit < total } });
});

// ── Review state machine ───────────────────────────────────────────

const TRANSITIONS: Record<string, string[]> = {
  SUBMITTED: ["UNDER_REVIEW", "INTERVIEW_SCHEDULED", "ACCEPTED", "REJECTED"],
  UNDER_REVIEW: ["INTERVIEW_SCHEDULED", "ACCEPTED", "REJECTED"],
  INTERVIEW_SCHEDULED: ["INTERVIEW_SCHEDULED", "ACCEPTED", "REJECTED"],
  ACCEPTED: [],
  REJECTED: [],
};

router.post(
  "/:id/review",
  requireAuth,
  requireRole("ADMIN"),
  validate({
    body: z.object({
      action: z.enum(["UNDER_REVIEW", "INTERVIEW_SCHEDULED", "ACCEPTED", "REJECTED"]),
      interviewUrl: z.string().url().nullable().optional(),
      interviewAt: z.coerce.date().nullable().optional(),
      note: z.string().trim().max(2000).nullable().optional(),
    }),
  }),
  async (req, res) => {
    const { action, interviewUrl, interviewAt, note } = body<{
      action: "UNDER_REVIEW" | "INTERVIEW_SCHEDULED" | "ACCEPTED" | "REJECTED";
      interviewUrl?: string | null; interviewAt?: Date | null; note?: string | null;
    }>(req);

    const application = await prisma.mentorApplication.findUnique({
      where: { id: req.params.id },
      include: includeFull,
    });
    if (!application) throw ApiError.notFound("Application not found");

    const allowed = TRANSITIONS[application.status] ?? [];
    if (!allowed.includes(action)) {
      throw ApiError.badRequest(`Cannot move from ${application.status} to ${action}`, "INVALID_TRANSITION");
    }

    // Re-scheduling an already-scheduled interview: same flow, edited time/link.
    let isReschedule = false;
    let mentorParticipantId: string | null = null;

    // Lock the application row for the whole transition. Two admins accepting
    // the same application serialise here: the second re-reads ACCEPTED and is
    // rejected before it can create a duplicate participant row.
    await prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status FROM "MentorApplication" WHERE id = ${application.id} FOR UPDATE
      `;
      const current = locked[0];
      if (!current) throw ApiError.notFound("Application not found");

      const allowedNow = TRANSITIONS[current.status] ?? [];
      if (!allowedNow.includes(action)) {
        throw ApiError.badRequest(`Cannot move from ${current.status} to ${action}`, "INVALID_TRANSITION");
      }
      isReschedule = action === "INTERVIEW_SCHEDULED" && current.status === "INTERVIEW_SCHEDULED";

      if (action === "ACCEPTED") {
        const existing = await tx.courseParticipant.findUnique({
          where: { courseId_userId: { courseId: application.courseId, userId: application.userId } },
          select: { id: true },
        });
        if (existing) throw ApiError.conflict("This user already participates in the course", "ALREADY_PARTICIPANT");

        const created = await tx.courseParticipant.create({
          data: {
            courseId: application.courseId,
            userId: application.userId,
            role: "MENTOR",
            capacity: null, // null → platform mentor_capacity setting
            status: "ACTIVE",
          },
        });
        mentorParticipantId = created.id;
      }

      await tx.mentorApplication.update({
        where: { id: application.id },
        data: {
          status: action,
          reviewedById: req.user!.id,
          reviewedAt: new Date(),
          reviewNote: note ?? application.reviewNote,
          ...(action === "INTERVIEW_SCHEDULED"
            ? { interviewUrl: interviewUrl ?? application.interviewUrl, interviewAt: interviewAt ?? application.interviewAt }
            : {}),
        },
      });
    });

    const whenInterview = interviewAt ?? application.interviewAt ?? null;
    const joinLink = interviewUrl ?? application.interviewUrl ?? null;
    const viewLink = `${config.appBaseUrl}/dashboard/mentor/applications/${application.id}`;
    const interviewEmail = action === "INTERVIEW_SCHEDULED";

    await dispatchNotificationEvent({
      eventType: interviewEmail ? "meeting.scheduled" : "application.reviewed",
      recipients: [{ userId: application.userId, email: application.user.email, firstName: application.user.firstName }],
      senderId: req.user!.id,
      courseId: application.courseId,
      title:
        action === "ACCEPTED" ? "You're hired as a mentor!" :
        interviewEmail ? (isReschedule ? "Interview rescheduled" : "Interview scheduled") :
        "Mentor application update",
      body:
        action === "ACCEPTED"
          ? `Congratulations - you are now a mentor for ${application.course.title}.`
          : interviewEmail
            ? `Your interview for ${application.course.title} has been ${isReschedule ? "rescheduled" : "scheduled"}${interviewAt ? ` for ${formatDateTime(interviewAt)}` : ""}.`
            : `Your application for ${application.course.title} moved to ${action.replace("_", " ").toLowerCase()}.`,
      actionUrl: interviewEmail ? joinLink ?? viewLink : viewLink,
      emailSubject: interviewEmail
        ? `Interview ${isReschedule ? "rescheduled" : "scheduled"} - ${application.course.title}`
        : `Your EduAltTech mentor application - ${action.replace("_", " ").toLowerCase()}`,
      emailTitle: interviewEmail ? `Interview ${isReschedule ? "rescheduled" : "scheduled"}` : "Application update",
      emailIntroHtml: interviewEmail
        ? `Your mentor interview for <strong>${escapeHtml(application.course.title)}</strong> is ${isReschedule ? "rescheduled" : "scheduled"}${
            whenInterview ? ` for <strong>${escapeHtml(formatDateTime(whenInterview))}</strong>` : ""
          }. Join on time using the button below - your interview window opens at the scheduled time.`
        : `Your mentor application for <strong>${escapeHtml(application.course.title)}</strong> is now <strong>${escapeHtml(action.replace("_", " ").toLowerCase())}</strong>.`,
      emailCtaLabel: interviewEmail ? (joinLink ? "Join interview" : "View your application") : "View your applications",
      idempotencyScope: `app-review:${application.id}:${action}:${Date.now()}`,
    });

    audit(req.user!.id, `application.${action.toLowerCase()}`, "mentorApplication", application.id, {
      courseId: application.courseId,
      applicantId: application.userId,
    });

    const fresh = await prisma.mentorApplication.findUnique({ where: { id: application.id }, include: includeFull });
    res.json({ success: true, data: { application: fresh, mentorParticipantId } });
  },
);

// Resume download (private bucket → short-lived signed URL)
router.get("/:id/resume", requireAuth, async (req, res) => {
  const application = await prisma.mentorApplication.findUnique({ where: { id: req.params.id }, select: { userId: true, resumePath: true } });
  if (!application?.resumePath) throw ApiError.notFound("No resume on this application");
  if (application.userId !== req.user!.id && req.user!.role !== "ADMIN") throw ApiError.forbidden("Not your resume");
  const url = await signedUrl(application.resumePath);
  res.json({ success: true, data: { url } });
});

export default router;
