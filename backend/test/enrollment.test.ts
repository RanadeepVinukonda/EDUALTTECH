import { describe, it, expect, beforeEach, vi } from "vitest";

const { mockPrisma, mockEnrollLearner, mockAudit, mockDispatchNotification, mockTrackEvent } = vi.hoisted(() => ({
  mockPrisma: {
    order: { findUnique: vi.fn() },
    $transaction: vi.fn(),
  },
  mockEnrollLearner: vi.fn(),
  mockAudit: vi.fn(),
  mockDispatchNotification: vi.fn().mockResolvedValue({ inAppCount: 0, queuedCount: 0 }),
  mockTrackEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../src/lib/prisma.js", () => ({ prisma: mockPrisma }));
vi.mock("../src/lib/enrollment-helpers.js", () => ({ enrollLearner: mockEnrollLearner }));
vi.mock("../src/lib/audit.js", () => ({ audit: mockAudit }));
vi.mock("../src/services/notifications.service.js", () => ({
  dispatchNotificationEvent: mockDispatchNotification,
}));
vi.mock("../src/services/analytics.service.js", () => ({
  trackBusinessEvent: mockTrackEvent,
}));

import { fulfillPaidOrder, enrollFree, computeOrderLedgerSplit } from "../src/lib/enrollment.js";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("fulfillPaidOrder - payment/enrollment integrity", () => {
  it("enrolls exactly once, records payment + ledger split + pending settlement", async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      id: "o1",
      orderNumber: "ORD-1",
      userId: "u1",
      courseId: "c1",
      mentorUserId: "m1",
      amountPaise: 10000,
      currency: "INR",
      course: { title: "AI Bootcamp", slug: "ai-bootcamp" },
    });
    const tx = {
      order: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        update: vi.fn().mockResolvedValue({}),
      },
      payment: { findUnique: vi.fn().mockResolvedValue(null), create: vi.fn().mockResolvedValue({}) },
      courseParticipant: { findUnique: vi.fn().mockResolvedValue({ mentorUserId: "m1" }) },
      settlementRecord: { create: vi.fn().mockResolvedValue({}) },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));
    mockEnrollLearner.mockResolvedValue("p1");

    const result = await fulfillPaidOrder("o1", { razorpayPaymentId: "pay1", signature: "sig" });

    expect(result.alreadyPaid).toBe(false);
    expect(mockEnrollLearner).toHaveBeenCalledExactlyOnceWith(tx, "c1", "u1", "m1");
    expect(tx.payment.create).toHaveBeenCalledOnce();
    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: "o1" },
      data: {
        mentorUserId: "m1",
        grossAmountPaise: 10000,
        gatewayFeePaise: 200,
        platformFeePaise: 1960,
        mentorSharePaise: 7840,
      },
    });
    expect(tx.settlementRecord.create).toHaveBeenCalledOnce();
    expect(mockAudit).toHaveBeenCalled();
    expect(mockDispatchNotification).toHaveBeenCalled();
  });

  it("does NOT double-enroll when a duplicate webhook races in (single-flight gate)", async () => {
    mockPrisma.order.findUnique.mockResolvedValue({
      id: "o1",
      orderNumber: "ORD-1",
      userId: "u1",
      courseId: "c1",
      amountPaise: 10000,
      currency: "INR",
      course: { title: "AI", slug: "ai" },
    });
    const tx = {
      order: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      payment: { findUnique: vi.fn().mockResolvedValue({ id: "pay1" }), create: vi.fn() },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));

    const result = await fulfillPaidOrder("o1", { razorpayPaymentId: "pay1", signature: "sig" });

    expect(result.alreadyPaid).toBe(true);
    expect(mockEnrollLearner).not.toHaveBeenCalled();
    expect(tx.payment.create).not.toHaveBeenCalled();
  });

  it("throws NOT_FOUND for an unknown order", async () => {
    mockPrisma.order.findUnique.mockResolvedValue(null);
    await expect(
      fulfillPaidOrder("missing", { razorpayPaymentId: "pay1", signature: "sig" }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("computeOrderLedgerSplit", () => {
  it("splits 80/20 after gateway fee when mentor is assigned", () => {
    expect(computeOrderLedgerSplit({ grossAmountPaise: 50000, hasMentor: true, gatewayFeePaise: 1000 })).toEqual({
      grossAmountPaise: 50000,
      gatewayFeePaise: 1000,
      platformFeePaise: 9800,
      mentorSharePaise: 39200,
    });
  });

  it("routes 100% net to platform when unassigned", () => {
    expect(computeOrderLedgerSplit({ grossAmountPaise: 10000, hasMentor: false })).toEqual({
      grossAmountPaise: 10000,
      gatewayFeePaise: 200,
      platformFeePaise: 9800,
      mentorSharePaise: 0,
    });
  });
});

describe("enrollFree", () => {
  it("refuses a duplicate enrollment with ALREADY_ENROLLED", async () => {
    const tx = {
      courseParticipant: { findUnique: vi.fn().mockResolvedValue({ id: "p1", status: "ACTIVE", mentorUserId: null }) },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));

    await expect(enrollFree("c1", "u1")).rejects.toMatchObject({ code: "ALREADY_ENROLLED" });
    expect(mockEnrollLearner).not.toHaveBeenCalled();
  });

  it("enrolls and returns the assigned mentor on success", async () => {
    const tx = {
      courseParticipant: {
        findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ mentorUserId: "m1" }),
      },
      course: {
        findUnique: vi.fn().mockResolvedValue({ title: "AI Foundations", slug: "ai-foundations" }),
      },
    };
    mockPrisma.$transaction.mockImplementation(async (cb: (t: unknown) => unknown) => cb(tx));
    mockEnrollLearner.mockResolvedValue("p1");

    const result = await enrollFree("c1", "u1");
    expect(result).toEqual({ participantId: "p1", mentorUserId: "m1" });
    expect(mockAudit).toHaveBeenCalledWith("u1", "course.enrolled_free", "course", "c1");
  });
});
