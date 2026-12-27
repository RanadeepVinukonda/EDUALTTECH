import { prisma } from "../lib/prisma.js";
import { logger } from "../utils/logger.js";

export type BusinessAnalyticsEventName =
  | "course_view"
  | "mentor_view"
  | "begin_checkout"
  | "purchase"
  | "application_start"
  | "application_submit"
  | "sign_up"
  | "poll_vote";

export interface TrackAnalyticsInput {
  eventName: BusinessAnalyticsEventName;
  courseId?: string;
  mentorId?: string;
  userId?: string;
  sessionHash?: string;
  meta?: Record<string, string | number | boolean>;
}

/** Records a strictly non-PII business analytics event best-effort. */
export async function trackBusinessEvent(input: TrackAnalyticsInput): Promise<void> {
  try {
    await prisma.analyticsEvent.create({
      data: {
        eventName: input.eventName,
        courseId: input.courseId ?? null,
        mentorId: input.mentorId ?? null,
        userId: input.userId ?? null,
        sessionHash: input.sessionHash ?? null,
        meta: input.meta ?? undefined,
      },
    });
  } catch (err) {
    logger.warn("analytics event record skipped", { eventName: input.eventName, err: String(err) });
  }
}

export interface CourseSupplyDemandRow {
  courseId: string;
  title: string;
  slug: string;
  enrolledLearners: number;
  approvedMentors: number;
  totalMentorCapacity: number;
  remainingSeats: number;
  utilizationPct: number;
  openPollDemand: number;
  shortageFlag: boolean;
  shortageReason: string | null;
}

export function computeSupplyDemand(args: {
  courses: Array<{ id: string; title: string; slug: string }>;
  participants: Array<{ courseId: string; role: string; status: string; capacity: number | null }>;
  openPollVotesByCourseId: Map<string, number>;
  defaultCapacity: number;
}): CourseSupplyDemandRow[] {
  const byCourse = new Map<
    string,
    { learners: number; mentors: number; capacity: number }
  >();

  for (const p of args.participants) {
    if (p.status !== "ACTIVE") continue;
    const entry = byCourse.get(p.courseId) ?? { learners: 0, mentors: 0, capacity: 0 };
    if (p.role === "LEARNER") {
      entry.learners += 1;
    } else if (p.role === "MENTOR") {
      entry.mentors += 1;
      entry.capacity += p.capacity && p.capacity > 0 ? p.capacity : args.defaultCapacity;
    }
    byCourse.set(p.courseId, entry);
  }

  return args.courses.map((course) => {
    const counts = byCourse.get(course.id) ?? { learners: 0, mentors: 0, capacity: 0 };
    const remainingSeats = Math.max(0, counts.capacity - counts.learners);
    const utilizationPct =
      counts.capacity > 0
        ? Math.min(100, Math.round((counts.learners / counts.capacity) * 100))
        : counts.learners > 0
          ? 100
          : 0;
    const openPollDemand = args.openPollVotesByCourseId.get(course.id) ?? 0;

    let shortageReason: string | null = null;
    const demandExceedsSupply =
      (counts.learners > 0 && counts.mentors === 0) ||
      (counts.capacity > 0 && counts.learners > counts.capacity) ||
      (openPollDemand >= 25 && counts.mentors === 0);

    if (counts.learners > 0 && counts.mentors === 0) {
      shortageReason = "Demand exceeds supply (0 mentors) — hire mentors";
    } else if (counts.capacity > 0 && counts.learners > counts.capacity) {
      shortageReason = `Demand exceeds capacity (${counts.learners}/${counts.capacity}) — hire mentors`;
    } else if (openPollDemand >= 25 && counts.mentors === 0) {
      shortageReason = `High poll demand (${openPollDemand} votes, 0 mentors) — hire mentors`;
    } else if (counts.mentors > 0 && remainingSeats <= 3) {
      shortageReason = `Only ${remainingSeats} mentor seat${remainingSeats === 1 ? "" : "s"} left`;
    }

    return {
      courseId: course.id,
      title: course.title,
      slug: course.slug,
      enrolledLearners: counts.learners,
      approvedMentors: counts.mentors,
      totalMentorCapacity: counts.capacity,
      remainingSeats,
      utilizationPct,
      openPollDemand,
      shortageFlag: Boolean(shortageReason || demandExceedsSupply),
      shortageReason,
    };
  });
}

export interface FinancialLedgerSummary {
  grossRevenuePaise: number;
  gatewayFeePaise: number;
  platformSharePaise: number;
  mentorSharePaise: number;
  refundedPaise: number;
  netRevenuePaise: number;
  pendingSettlementsPaise: number;
  paidSettlementsPaise: number;
  settlementMode: "manual-ledger";
  note: string;
}

export function computeFinancialLedger(
  orders: Array<{
    status: string;
    amountPaise: number;
    grossAmountPaise: number | null;
    gatewayFeePaise: number | null;
    platformFeePaise: number | null;
    mentorSharePaise: number | null;
    refundedAmountPaise: number | null;
  }>,
  settlements: Array<{ status: string; amountPaise: number }>,
): FinancialLedgerSummary {
  let grossRevenuePaise = 0;
  let gatewayFeePaise = 0;
  let platformSharePaise = 0;
  let mentorSharePaise = 0;
  let refundedPaise = 0;

  for (const o of orders) {
    const gross = o.grossAmountPaise ?? o.amountPaise;
    if (o.status === "PAID") {
      const fee = o.gatewayFeePaise ?? Math.round(gross * 0.02);
      const net = Math.max(0, gross - fee);
      const mentor = o.mentorSharePaise ?? 0;
      const platform = o.platformFeePaise ?? Math.max(0, net - mentor);
      grossRevenuePaise += gross;
      gatewayFeePaise += fee;
      platformSharePaise += platform;
      mentorSharePaise += mentor;
    } else if (o.status === "REFUNDED") {
      grossRevenuePaise += gross;
      refundedPaise += o.refundedAmountPaise ?? gross;
    }
  }

  let pendingSettlementsPaise = 0;
  let paidSettlementsPaise = 0;
  for (const s of settlements) {
    if (s.status === "PENDING") pendingSettlementsPaise += s.amountPaise;
    else if (s.status === "PAID") paidSettlementsPaise += s.amountPaise;
  }

  return {
    grossRevenuePaise,
    gatewayFeePaise,
    platformSharePaise,
    mentorSharePaise,
    refundedPaise,
    netRevenuePaise: Math.max(0, grossRevenuePaise - gatewayFeePaise - refundedPaise),
    pendingSettlementsPaise,
    paidSettlementsPaise,
    settlementMode: "manual-ledger",
    note: "Ledger tracks Razorpay captured fees (2% fallback estimate if gateway fee absent) and 80/20 mentor-platform split. Payout settlements are recorded manually here until Razorpay Route automated transfers are enabled.",
  };
}
