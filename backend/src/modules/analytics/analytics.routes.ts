import { Router } from "express";
import { z } from "zod";
import { optionalAuth, requireAuth, requireRole } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { prisma } from "../../lib/prisma.js";
import { getCourseAccess } from "../../lib/course-access.js";
import { trackBusinessEvent } from "../../services/analytics.service.js";
import { ApiError } from "../../utils/ApiError.js";

const router = Router();

router.post(
  "/track",
  optionalAuth,
  validate({
    body: z.object({
      eventName: z.enum(["course_view", "mentor_view", "begin_checkout", "application_start", "poll_vote"]),
      courseId: z.string().min(1).max(60).optional(),
      mentorId: z.string().min(1).max(60).optional(),
      sessionHash: z.string().min(1).max(64).optional(),
      meta: z.record(z.string(), z.union([z.string().max(120), z.number(), z.boolean()])).optional(),
    }),
  }),
  async (req, res) => {
    const input = body<{
      eventName: "course_view" | "mentor_view" | "begin_checkout" | "application_start" | "poll_vote";
      courseId?: string;
      mentorId?: string;
      sessionHash?: string;
      meta?: Record<string, string | number | boolean>;
    }>(req);

    await trackBusinessEvent({
      ...input,
      userId: req.user?.id,
    });

    res.status(202).json({ success: true, data: { accepted: true } });
  },
);

// ── Admin Ecosystem Analytics ────────────────────────────────────────

router.get("/ecosystem/admin", requireAuth, requireRole("ADMIN"), async (_req, res) => {
  const [
    coursesTotal,
    coursesPublished,
    awaitingReview,
    enrollmentsTotal,
    enrollmentsCompleted,
    certificatesCount,
    gradedAssignments,
    evaluatedProjects,
  ] = await Promise.all([
    prisma.course.count(),
    prisma.course.count({ where: { status: "PUBLISHED" } }),
    prisma.course.count({ where: { lifecycleStatus: "SUBMITTED_FOR_REVIEW" } }),
    prisma.courseParticipant.count({ where: { role: "LEARNER" } }),
    prisma.courseParticipant.count({ where: { role: "LEARNER", status: "COMPLETED" } }),
    prisma.certificate.count({ where: { revokedAt: null } }),
    prisma.assignmentSubmission.aggregate({
      where: { status: { in: ["GRADED", "ACCEPTED"] }, score: { not: null } },
      _avg: { score: true },
      _count: true,
    }),
    prisma.projectSubmission.aggregate({
      where: { status: "ACCEPTED", weightedScore: { not: null } },
      _avg: { weightedScore: true },
      _count: true,
    }),
  ]);

  res.json({
    success: true,
    data: {
      coursesTotal,
      coursesPublished,
      awaitingReview,
      enrollmentsTotal,
      enrollmentsCompleted,
      learnerCompletionRatePct: enrollmentsTotal ? Math.round((enrollmentsCompleted / enrollmentsTotal) * 100) : 0,
      certificatesCount,
      avgAssignmentScore: Number((gradedAssignments._avg.score ?? 0).toFixed(1)),
      gradedAssignmentCount: gradedAssignments._count,
      avgProjectScorePct: Number((evaluatedProjects._avg.weightedScore ?? 0).toFixed(1)),
      acceptedProjectCount: evaluatedProjects._count,
    },
  });
});

// ── Mentor Course Analytics ──────────────────────────────────────────

router.get("/ecosystem/mentor/:courseId", requireAuth, async (req, res) => {
  const courseId = req.params.courseId!;
  const access = await getCourseAccess(courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  const [learners, pendingAssignSubs, pendingProjSubs, openDoubts, overdueAssignments] = await Promise.all([
    prisma.courseParticipant.findMany({
      where: { courseId, role: "LEARNER", status: { in: ["ACTIVE", "COMPLETED"] } },
      select: { id: true, progressPct: true, status: true, lastActiveAt: true },
    }),
    prisma.assignmentSubmission.count({
      where: { assignment: { courseVersion: { courseId } }, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    }),
    prisma.projectSubmission.count({
      where: { project: { courseVersion: { courseId } }, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } },
    }),
    prisma.conversation.count({ where: { courseId, doubtStatus: "OPEN" } }),
    prisma.assignment.count({ where: { courseVersion: { courseId }, deadlineAt: { lt: new Date() }, isPublished: true } }),
  ]);

  const avgProgress = learners.length
    ? Math.round(learners.reduce((s, l) => s + l.progressPct, 0) / learners.length)
    : 0;

  res.json({
    success: true,
    data: {
      learnersCount: learners.length,
      completedLearnersCount: learners.filter((l) => l.status === "COMPLETED").length,
      avgProgressPct: avgProgress,
      pendingSubmissions: pendingAssignSubs + pendingProjSubs,
      openDoubts,
      overdueAssignments,
    },
  });
});

export default router;
