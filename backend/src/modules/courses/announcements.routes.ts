import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../lib/audit.js";
import { getCourseAccess } from "../../lib/course-access.js";
import { escapeHtml } from "../../lib/email.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";

const router = Router();

// Mounted at /api → /api/courses/:courseId/announcements & /api/announcements/:id
router.get("/courses/:courseId/announcements", requireAuth, async (req, res) => {
  const access = await getCourseAccess(req.params.courseId, req.user!);
  if (!access.canRead) throw ApiError.forbidden("You are not part of this course");

  const announcements = await prisma.courseAnnouncement.findMany({
    where: { courseId: req.params.courseId },
    orderBy: { createdAt: "desc" },
    take: 30,
    include: {
      author: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
      course: { select: { id: true, slug: true, title: true } },
    },
  });

  res.json({ success: true, data: { announcements } });
});

router.post(
  "/courses/:courseId/announcements",
  requireAuth,
  validate({
    body: z.object({
      title: z.string().trim().min(2).max(160),
      body: z.string().trim().min(3).max(4000),
    }),
  }),
  async (req, res) => {
    const access = await getCourseAccess(req.params.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Mentor or course-owner access required");

    const input = body<{ title: string; body: string }>(req);
    const announcement = await prisma.courseAnnouncement.create({
      data: {
        courseId: req.params.courseId,
        authorId: req.user!.id,
        title: input.title,
        body: input.body,
      },
      include: {
        author: { select: { id: true, firstName: true, lastName: true, avatarUrl: true } },
        course: { select: { id: true, slug: true, title: true } },
      },
    });

    const learners = await prisma.courseParticipant.findMany({
      where: { courseId: req.params.courseId, role: "LEARNER", status: "ACTIVE" },
      select: { userId: true, user: { select: { email: true, firstName: true } } },
    });

    if (learners.length > 0) {
      await dispatchNotificationEvent({
        eventType: "announcement.published",
        recipients: learners.map((l) => ({ userId: l.userId, email: l.user.email, firstName: l.user.firstName })),
        senderId: req.user!.id,
        courseId: req.params.courseId,
        title: `${announcement.course.title}: ${announcement.title}`,
        body: announcement.body.slice(0, 180),
        actionUrl: "/dashboard",
        emailSubject: `Course announcement: ${announcement.title}`,
        emailTitle: `New announcement in ${escapeHtml(announcement.course.title)}`,
        emailIntroHtml: `<p>${escapeHtml(announcement.body)}</p>`,
        emailCtaLabel: "View on dashboard",
        idempotencyScope: `announcement:${announcement.id}`,
      }).catch(() => undefined);
    }

    audit(req.user!.id, "announcement.created", "courseAnnouncement", announcement.id, {
      courseId: req.params.courseId,
    });
    res.status(201).json({ success: true, data: { announcement } });
  },
);

router.delete("/announcements/:id", requireAuth, async (req, res) => {
  const existing = await prisma.courseAnnouncement.findUnique({
    where: { id: req.params.id },
    select: { id: true, courseId: true },
  });
  if (!existing) throw ApiError.notFound("Announcement not found");
  const access = await getCourseAccess(existing.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or course-owner access required");

  await prisma.courseAnnouncement.delete({ where: { id: existing.id } });
  audit(req.user!.id, "announcement.deleted", "courseAnnouncement", existing.id, { courseId: existing.courseId });
  res.json({ success: true, data: { ok: true } });
});

export default router;
