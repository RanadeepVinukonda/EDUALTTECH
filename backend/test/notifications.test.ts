import { describe, it, expect, beforeEach, vi } from "vitest";

const { mockPrisma, mockEmailService } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findMany: vi.fn() },
    notificationPreference: { findMany: vi.fn() },
    notification: { createMany: vi.fn() },
    notificationDelivery: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn() },
  },
  mockEmailService: {
    send: vi.fn(),
  },
}));

vi.mock("../src/lib/prisma.js", () => ({ prisma: mockPrisma }));
vi.mock("../src/lib/email.js", async () => {
  const actual = await vi.importActual<typeof import("../src/lib/email.js")>("../src/lib/email.js");
  return { ...actual, emailService: mockEmailService };
});

import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  dispatchNotificationEvent,
  emailAllowedByPreferences,
  processNotificationQueueBatch,
} from "../src/services/notifications.service.js";
import { runWithRuntimeContext } from "../src/config/runtime.js";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("notification preferences & queue dispatch", () => {
  it("gates email channels accurately by user notification preference flags", () => {
    expect(emailAllowedByPreferences("class.reminder", DEFAULT_NOTIFICATION_PREFERENCES)).toBe(true);
    expect(
      emailAllowedByPreferences("class.reminder", {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        classReminders: false,
      }),
    ).toBe(false);
    expect(
      emailAllowedByPreferences("payment.succeeded", {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        paymentEmails: false,
      }),
    ).toBe(false);
    expect(
      emailAllowedByPreferences("course.enrolled", {
        ...DEFAULT_NOTIFICATION_PREFERENCES,
        emailEnabled: false,
      }),
    ).toBe(false);
  });

  it("writes in-app notifications and enqueues email jobs to Cloudflare Queue binding", async () => {
    mockPrisma.user.findMany.mockResolvedValue([
      { id: "u1", email: "u1@example.test", firstName: "Asha" },
    ]);
    mockPrisma.notificationPreference.findMany.mockResolvedValue([]);
    mockPrisma.notification.createMany.mockResolvedValue({ count: 1 });
    mockPrisma.notificationDelivery.findUnique.mockResolvedValue(null);
    mockPrisma.notificationDelivery.create.mockResolvedValue({ id: "del-1" });

    const queueMock = {
      send: vi.fn().mockResolvedValue(undefined),
      sendBatch: vi.fn().mockResolvedValue(undefined),
    };

    const out = await runWithRuntimeContext(
      { env: { APP_BASE_URL: "https://www.edualttech.com" }, notificationQueue: queueMock },
      () =>
        dispatchNotificationEvent({
          eventType: "class.scheduled",
          recipients: [{ userId: "u1" }],
          title: "Live cohort session",
          body: "Friday 7 PM IST",
          idempotencyScope: "meeting:m1",
        }),
    );

    expect(out).toEqual({ inAppCount: 1, queuedCount: 1 });
    expect(mockPrisma.notification.createMany).toHaveBeenCalledOnce();
    expect(queueMock.sendBatch).toHaveBeenCalledWith([
      { body: { type: "email_delivery", deliveryId: "del-1" } },
    ]);
  });

  it("skips duplicate delivery keys on idempotency collision", async () => {
    mockPrisma.user.findMany.mockResolvedValue([
      { id: "u1", email: "u1@example.test", firstName: "Asha" },
    ]);
    mockPrisma.notificationPreference.findMany.mockResolvedValue([]);
    mockPrisma.notification.createMany.mockResolvedValue({ count: 1 });
    mockPrisma.notificationDelivery.findUnique.mockResolvedValue({ id: "existing", status: "SENT" });

    const out = await dispatchNotificationEvent({
      eventType: "class.reminder",
      recipients: [{ userId: "u1" }],
      title: "Reminder",
      body: "Starts soon",
      idempotencyScope: "meeting:m1",
    });

    expect(out.queuedCount).toBe(0);
    expect(mockPrisma.notificationDelivery.create).not.toHaveBeenCalled();
  });

  it("processes queue consumer batches cleanly and retries failed sends", async () => {
    mockPrisma.notificationDelivery.findUnique
      .mockResolvedValueOnce({
        id: "d-ok",
        status: "QUEUED",
        recipientEmail: "a@example.test",
        payload: { subject: "Hi", html: "<p>Hi</p>" },
      })
      .mockResolvedValueOnce({
        id: "d-fail",
        status: "QUEUED",
        recipientEmail: "b@example.test",
        payload: { subject: "Hi", html: "<p>Hi</p>" },
      });

    mockEmailService.send
      .mockResolvedValueOnce({ ok: true, status: "SENT", provider: "brevo" })
      .mockResolvedValueOnce({ ok: false, status: "FAILED", provider: "brevo", error: "HTTP 502" });
    mockPrisma.notificationDelivery.update.mockResolvedValue({});

    const msg1 = { body: { type: "email_delivery", deliveryId: "d-ok" }, ack: vi.fn(), retry: vi.fn() };
    const msg2 = { body: { type: "email_delivery", deliveryId: "d-fail" }, ack: vi.fn(), retry: vi.fn() };

    const res = await processNotificationQueueBatch([msg1, msg2]);
    expect(res).toEqual({ acked: 1, retried: 1 });
    expect(msg1.ack).toHaveBeenCalledOnce();
    expect(msg2.retry).toHaveBeenCalledOnce();
  });
});
