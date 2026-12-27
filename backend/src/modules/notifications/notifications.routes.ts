import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { booleanQuery } from "../../lib/query.js";
import { emailService } from "../../lib/email.js";
import { DEFAULT_NOTIFICATION_PREFERENCES } from "../../services/notifications.service.js";

const router = Router();

router.get("/", requireAuth, validate({ query: z.object({
  unreadOnly: booleanQuery.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
}) }), async (req, res) => {
  const { unreadOnly, page, limit } = req.query as unknown as { unreadOnly?: boolean; page: number; limit: number };
  const where = { recipientId: req.user!.id, ...(unreadOnly ? { readAt: null } : {}) };

  const [total, unread, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { recipientId: req.user!.id, readAt: null } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        sender: { select: { firstName: true, lastName: true, avatarUrl: true } },
        course: { select: { id: true, slug: true, title: true } },
      },
    }),
  ]);

  res.json({ success: true, data: { notifications, unread, total, page, limit, hasMore: page * limit < total } });
});

router.post("/read", requireAuth, validate({ body: z.object({ ids: z.array(z.string()).max(200).optional() }) }), async (req, res) => {
  const { ids } = body<{ ids?: string[] }>(req);
  const result = await prisma.notification.updateMany({
    where: { recipientId: req.user!.id, readAt: null, ...(ids && ids.length > 0 ? { id: { in: ids } } : {}) },
    data: { readAt: new Date() },
  });
  res.json({ success: true, data: { updated: result.count } });
});

router.get("/preferences", requireAuth, async (req, res) => {
  const pref = await prisma.notificationPreference.findUnique({
    where: { userId: req.user!.id },
  });
  res.json({
    success: true,
    data: {
      preferences: pref ?? { ...DEFAULT_NOTIFICATION_PREFERENCES, userId: req.user!.id },
    },
  });
});

router.put(
  "/preferences",
  requireAuth,
  validate({
    body: z.object({
      inAppEnabled: z.boolean().optional(),
      emailEnabled: z.boolean().optional(),
      classReminders: z.boolean().optional(),
      paymentEmails: z.boolean().optional(),
      applicationEmails: z.boolean().optional(),
      marketingEmails: z.boolean().optional(),
    }),
  }),
  async (req, res) => {
    const patch = body<Partial<typeof DEFAULT_NOTIFICATION_PREFERENCES>>(req);
    const updated = await prisma.notificationPreference.upsert({
      where: { userId: req.user!.id },
      create: { userId: req.user!.id, ...DEFAULT_NOTIFICATION_PREFERENCES, ...patch },
      update: patch,
    });
    res.json({ success: true, data: { preferences: updated } });
  },
);

router.get("/deliveries", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  const [counts, recent] = await Promise.all([
    prisma.notificationDelivery.groupBy({ by: ["status"], _count: true }),
    prisma.notificationDelivery.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        eventType: true,
        channel: true,
        status: true,
        provider: true,
        attempts: true,
        lastError: true,
        sentAt: true,
        createdAt: true,
      },
    }),
  ]);
  res.json({
    success: true,
    data: {
      emailConfig: emailService.validateConfiguration(),
      summary: Object.fromEntries(counts.map((c) => [c.status, c._count])),
      recent,
    },
  });
});

export default router;
