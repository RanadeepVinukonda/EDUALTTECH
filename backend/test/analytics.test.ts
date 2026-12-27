import { describe, it, expect } from "vitest";
import { computeFinancialLedger, computeSupplyDemand } from "../src/services/analytics.service.js";
import { scrubSentryEvent } from "../src/lib/sentry.js";

describe("mentor supply vs. learner demand calculation", () => {
  it("flags courses with active learners and zero mentors or low seat headroom", () => {
    const rows = computeSupplyDemand({
      courses: [
        { id: "c1", title: "AI Systems", slug: "ai-systems" },
        { id: "c2", title: "Classical Flute", slug: "flute" },
        { id: "c3", title: "Pottery Basics", slug: "pottery" },
      ],
      participants: [
        { courseId: "c1", role: "LEARNER", status: "ACTIVE", capacity: null },
        { courseId: "c1", role: "LEARNER", status: "ACTIVE", capacity: null },
        { courseId: "c2", role: "MENTOR", status: "ACTIVE", capacity: 10 },
        { courseId: "c2", role: "LEARNER", status: "ACTIVE", capacity: null },
        { courseId: "c2", role: "LEARNER", status: "ACTIVE", capacity: null },
        { courseId: "c3", role: "MENTOR", status: "ACTIVE", capacity: 2 },
        { courseId: "c3", role: "LEARNER", status: "ACTIVE", capacity: null },
      ],
      openPollVotesByCourseId: new Map([["c1", 40]]),
      defaultCapacity: 20,
    });

    expect(rows[0]).toMatchObject({
      courseId: "c1",
      enrolledLearners: 2,
      approvedMentors: 0,
      shortageFlag: true,
      openPollDemand: 40,
    });
    expect(rows[1]).toMatchObject({
      courseId: "c2",
      remainingSeats: 8,
      utilizationPct: 20,
      shortageFlag: false,
    });
    expect(rows[2]).toMatchObject({
      courseId: "c3",
      remainingSeats: 1,
      shortageFlag: true,
    });
  });
});

describe("financial ledger summary calculation", () => {
  it("aggregates gross, gateway fee, platform share, mentor share, refunds, and settlements", () => {
    const summary = computeFinancialLedger(
      [
        {
          status: "PAID",
          amountPaise: 10000,
          grossAmountPaise: 10000,
          gatewayFeePaise: 200,
          platformFeePaise: 1960,
          mentorSharePaise: 7840,
          refundedAmountPaise: null,
        },
        {
          status: "REFUNDED",
          amountPaise: 5000,
          grossAmountPaise: 5000,
          gatewayFeePaise: 100,
          platformFeePaise: 980,
          mentorSharePaise: 3920,
          refundedAmountPaise: 5000,
        },
      ],
      [
        { status: "PENDING", amountPaise: 7840 },
        { status: "PAID", amountPaise: 12000 },
      ],
    );

    expect(summary).toMatchObject({
      grossRevenuePaise: 15000,
      gatewayFeePaise: 200,
      platformSharePaise: 1960,
      mentorSharePaise: 7840,
      refundedPaise: 5000,
      netRevenuePaise: 9800,
      pendingSettlementsPaise: 7840,
      paidSettlementsPaise: 12000,
      settlementMode: "manual-ledger",
    });
  });
});

describe("Sentry PII scrubbing", () => {
  it("redacts auth headers, cookies, resume fields, and email strings", () => {
    const cleaned = scrubSentryEvent({
      request: {
        headers: {
          authorization: "Bearer secret_jwt",
          "x-razorpay-signature": "hmac123",
          "content-type": "application/json",
        },
        cookies: { sid: "secret" },
        data: {
          password: "my-password",
          email: "student@example.com",
          message: "Please email owner@edualttech.com back",
        },
      },
      user: { id: "usr_1", email: "student@example.com", name: "Rani" },
      extra: { resumeData: "base64...", note: "contact test@domain.in" },
    });

    expect(cleaned.request?.headers?.authorization).toBe("[redacted]");
    expect(cleaned.request?.headers?.["x-razorpay-signature"]).toBe("[redacted]");
    expect(cleaned.request?.cookies).toBeUndefined();
    expect(cleaned.user).toEqual({ id: "usr_1" });
    expect((cleaned.request?.data as Record<string, unknown>).password).toBe("[redacted]");
    expect((cleaned.request?.data as Record<string, unknown>).message).not.toContain("owner@edualttech.com");
    expect(cleaned.extra?.resumeData).toBe("[redacted]");
    expect(cleaned.extra?.note).toContain("[redacted-email]");
  });
});
