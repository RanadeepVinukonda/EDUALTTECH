import { prisma } from "./prisma.js";
import { enrollLearner } from "./enrollment-helpers.js";
import { audit } from "./audit.js";
import { ApiError } from "../utils/ApiError.js";
import { escapeHtml } from "./email.js";
import { dispatchNotificationEvent } from "../services/notifications.service.js";
import { trackBusinessEvent } from "../services/analytics.service.js";

export interface PaymentRecord {
  razorpayPaymentId: string;
  signature: string;
  method?: string;
  gatewayFeePaise?: number;
  rawPayload?: unknown;
}

export interface OrderLedgerSplit {
  grossAmountPaise: number;
  gatewayFeePaise: number;
  platformFeePaise: number;
  mentorSharePaise: number;
}

/**
 * Pure financial split calculation for an order:
 * gatewayFeePaise (actual Razorpay fee if supplied, else 2% standard estimate)
 * deducted first; remaining net splits 80% mentor / 20% platform when a mentor
 * is assigned, or 100% platform when unassigned.
 */
export function computeOrderLedgerSplit(args: {
  grossAmountPaise: number;
  hasMentor: boolean;
  gatewayFeePaise?: number;
  platformShareBps?: number;
}): OrderLedgerSplit {
  const gross = Math.max(0, Math.round(args.grossAmountPaise));
  const gatewayFee =
    typeof args.gatewayFeePaise === "number" && args.gatewayFeePaise >= 0
      ? Math.min(gross, Math.round(args.gatewayFeePaise))
      : Math.round(gross * 0.02);
  const netAfterGateway = Math.max(0, gross - gatewayFee);

  if (!args.hasMentor) {
    return {
      grossAmountPaise: gross,
      gatewayFeePaise: gatewayFee,
      platformFeePaise: netAfterGateway,
      mentorSharePaise: 0,
    };
  }

  const bps = Math.min(10_000, Math.max(0, args.platformShareBps ?? 2000));
  const platformFeePaise = Math.round((netAfterGateway * bps) / 10_000);
  const mentorSharePaise = Math.max(0, netAfterGateway - platformFeePaise);

  return {
    grossAmountPaise: gross,
    gatewayFeePaise: gatewayFee,
    platformFeePaise,
    mentorSharePaise,
  };
}

/**
 * Payment fulfilment: Order CREATED→PAID + payment row + ledger split +
 * settlement entry + enrollment, all in ONE transaction.
 */
export async function fulfillPaidOrder(orderId: string, payment: PaymentRecord): Promise<{ alreadyPaid: boolean }> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      userId: true,
      courseId: true,
      mentorUserId: true,
      amountPaise: true,
      currency: true,
      course: { select: { title: true, slug: true } },
    },
  });
  if (!order) throw ApiError.notFound("Order not found");

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, status: "CREATED" },
      data: { status: "PAID" },
    });

    const paymentExists = await tx.payment.findUnique({
      where: { razorpayPaymentId: payment.razorpayPaymentId },
      select: { id: true, rawPayload: true },
    });
    if (!paymentExists) {
      await tx.payment.create({
        data: {
          orderId,
          razorpayPaymentId: payment.razorpayPaymentId,
          signature: payment.signature,
          method: payment.method,
          verified: true,
          rawPayload: payment.rawPayload as never,
        },
      });
    } else if (payment.rawPayload && !paymentExists.rawPayload) {
      await tx.payment.update({
        where: { id: paymentExists.id },
        data: {
          method: payment.method ?? undefined,
          rawPayload: payment.rawPayload as never,
        },
      });
    }

    if (claimed.count === 0) {
      // Browser /verify often wins the race before payment.captured webhook arrives;
      // reconcile exact Razorpay gateway fee & ledger split when the webhook delivers it.
      if (typeof payment.gatewayFeePaise === "number" && payment.gatewayFeePaise >= 0) {
        const currentOrder = await tx.order.findUnique({
          where: { id: orderId },
          select: { status: true, mentorUserId: true, gatewayFeePaise: true },
        });
        if (currentOrder?.status === "PAID" && currentOrder.gatewayFeePaise !== payment.gatewayFeePaise) {
          const split = computeOrderLedgerSplit({
            grossAmountPaise: order.amountPaise,
            hasMentor: Boolean(currentOrder.mentorUserId),
            gatewayFeePaise: payment.gatewayFeePaise,
          });
          await tx.order.update({
            where: { id: orderId },
            data: {
              gatewayFeePaise: split.gatewayFeePaise,
              platformFeePaise: split.platformFeePaise,
              mentorSharePaise: split.mentorSharePaise,
            },
          });
          if (currentOrder.mentorUserId) {
            await tx.settlementRecord.updateMany({
              where: {
                mentorUserId: currentOrder.mentorUserId,
                courseId: order.courseId,
                status: "PENDING",
                referenceNote: `Order ${order.orderNumber}`,
              },
              data: { amountPaise: split.mentorSharePaise },
            });
          }
        }
      }
      return { alreadyPaid: true, assignedMentorUserId: null as string | null };
    }

    const participantId = await enrollLearner(tx, order.courseId, order.userId, order.mentorUserId);
    const participant = await tx.courseParticipant.findUnique({
      where: { id: participantId },
      select: { mentorUserId: true },
    });
    const assignedMentorUserId = participant?.mentorUserId ?? order.mentorUserId ?? null;

    const split = computeOrderLedgerSplit({
      grossAmountPaise: order.amountPaise,
      hasMentor: Boolean(assignedMentorUserId),
      gatewayFeePaise: payment.gatewayFeePaise,
    });

    await tx.order.update({
      where: { id: orderId },
      data: {
        mentorUserId: assignedMentorUserId,
        grossAmountPaise: split.grossAmountPaise,
        gatewayFeePaise: split.gatewayFeePaise,
        platformFeePaise: split.platformFeePaise,
        mentorSharePaise: split.mentorSharePaise,
      },
    });

    if (assignedMentorUserId && split.mentorSharePaise > 0) {
      await tx.settlementRecord.create({
        data: {
          mentorUserId: assignedMentorUserId,
          courseId: order.courseId,
          amountPaise: split.mentorSharePaise,
          currency: order.currency,
          status: "PENDING",
          referenceNote: `Order ${order.orderNumber}`,
        },
      });
    }

    return { alreadyPaid: false, assignedMentorUserId };
  });

  if (!result.alreadyPaid) {
    audit(order.userId, "order.paid", "order", orderId, { courseId: order.courseId });

    const amountFormatted = `${order.currency} ${(order.amountPaise / 100).toFixed(2)}`;
    await Promise.all([
      trackBusinessEvent({ eventName: "purchase", courseId: order.courseId, userId: order.userId, meta: { amountPaise: order.amountPaise } }),
      dispatchNotificationEvent({
        eventType: "payment.succeeded",
        recipients: [{ userId: order.userId }],
        courseId: order.courseId,
        title: "Payment confirmed",
        body: `Payment of ${amountFormatted} confirmed for ${order.course.title} (Order ${order.orderNumber}).`,
        actionUrl: `/dashboard/courses/${order.course.slug}`,
        emailSubject: `Payment receipt - ${order.course.title}`,
        emailTitle: "Payment confirmed",
        emailIntroHtml: `Your payment of <strong>${escapeHtml(amountFormatted)}</strong> for <strong>${escapeHtml(order.course.title)}</strong> succeeded (Order <strong>${escapeHtml(order.orderNumber)}</strong>). Your workspace is ready.`,
        emailCtaLabel: "Open course workspace",
        idempotencyScope: `payment-ok:${order.id}`,
      }).catch(() => undefined),
      result.assignedMentorUserId
        ? dispatchNotificationEvent({
            eventType: "one_on_one.booked",
            recipients: [{ userId: result.assignedMentorUserId }],
            senderId: order.userId,
            courseId: order.courseId,
            title: "New 1-on-1 mentorship seat assigned",
            body: `A learner enrolled in ${order.course.title} and matched to your mentorship cohort.`,
            actionUrl: `/dashboard/courses/${order.course.slug}`,
            sendInApp: false,
            idempotencyScope: `mentor-match:${order.id}`,
          }).catch(() => undefined)
        : Promise.resolve(),
    ]);
  }

  return { alreadyPaid: result.alreadyPaid };
}

/** Free course enrollment (no order). Throws when already enrolled. */
export async function enrollFree(
  courseId: string,
  userId: string,
  preferredMentorUserId?: string | null,
): Promise<{ participantId: string; mentorUserId: string | null }> {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.courseParticipant.findUnique({
      where: { courseId_userId: { courseId, userId } },
      select: { id: true, status: true, mentorUserId: true },
    });
    if (existing) throw ApiError.conflict("You are already enrolled in this course", "ALREADY_ENROLLED");

    const participantId = await enrollLearner(tx, courseId, userId, preferredMentorUserId);
    const [row, course] = await Promise.all([
      tx.courseParticipant.findUnique({ where: { id: participantId }, select: { mentorUserId: true } }),
      tx.course.findUnique({ where: { id: courseId }, select: { title: true, slug: true } }),
    ]);
    return { participantId, mentorUserId: row?.mentorUserId ?? null, course };
  });

  audit(userId, "course.enrolled_free", "course", courseId);

  if (result.course) {
    await dispatchNotificationEvent({
      eventType: "course.enrolled",
      recipients: [{ userId }],
      courseId,
      title: `Welcome to ${result.course.title}`,
      body: `Your free enrollment in ${result.course.title} is confirmed.`,
      actionUrl: `/dashboard/courses/${result.course.slug}`,
      emailSubject: `Enrolled: ${result.course.title}`,
      emailTitle: "You're enrolled",
      emailIntroHtml: `You are now enrolled in <strong>${escapeHtml(result.course.title)}</strong>. Open your course roadmap to start learning.`,
      emailCtaLabel: "Open course",
      sendInApp: false, // inApp notification already created atomically in enrollLearner tx
      idempotencyScope: `enroll-free:${courseId}:${userId}`,
    }).catch(() => undefined);
  }

  return { participantId: result.participantId, mentorUserId: result.mentorUserId };
}
