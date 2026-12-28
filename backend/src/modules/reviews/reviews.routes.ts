import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../lib/audit.js";
import { evaluateBlueprintCompliance } from "../../services/compliance.service.js";
import { runCourseQualityAssurance } from "../../services/qa.service.js";
import { compareCourseVersions } from "../../services/versioning.service.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

router.get("/", async (_req, res) => {
  const reviews = await prisma.courseReview.findMany({
    orderBy: { submittedAt: "desc" },
    take: 50,
    include: {
      submittedBy: { select: { id: true, firstName: true, lastName: true, email: true } },
      reviewer: { select: { firstName: true, lastName: true } },
      courseVersion: {
        include: {
          course: {
            select: {
              id: true, slug: true, title: true, category: true, level: true,
              status: true, lifecycleStatus: true,
            },
          },
        },
      },
      _count: { select: { comments: { where: { isResolved: false } } } },
    },
  });
  res.json({ success: true, data: { reviews } });
});

router.get("/courses/:courseId", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { id: req.params.courseId },
    include: {
      participants: {
        where: { role: "MENTOR", status: "ACTIVE" },
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          blueprintVersion: {
            include: {
              weeks: {
                orderBy: { weekNumber: "asc" },
                include: { modules: { orderBy: { order: "asc" }, include: { requirements: { orderBy: { order: "asc" }, include: { projectSpec: true } } } } },
              },
            },
          },
          lessons: {
            orderBy: { order: "asc" },
            include: {
              topic: { include: { chapter: true } },
              readingContent: true,
              videoContent: true,
              resources: true,
            },
          },
          assignments: { include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } } },
          projects: { include: { milestones: { orderBy: { order: "asc" } }, rubric: { include: { criteria: { orderBy: { order: "asc" } } } } } },
          meetings: { orderBy: { scheduledAt: "asc" } },
          reviews: {
            orderBy: { submittedAt: "desc" },
            include: {
              submittedBy: { select: { firstName: true, lastName: true } },
              comments: {
                orderBy: { createdAt: "asc" },
                include: { author: { select: { firstName: true, lastName: true } } },
              },
            },
          },
          complianceExceptions: true,
        },
      },
      approvalHistory: {
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { firstName: true, lastName: true } } },
      },
    },
  });
  if (!course) throw ApiError.notFound("Course not found");

  const activeDraft = course.versions[0] ?? null;
  const qa = activeDraft ? await runCourseQualityAssurance(activeDraft.id) : null;
  const publishedVer = course.versions.find((v) => v.status === "PUBLISHED") ?? null;
  const versionDiff =
    publishedVer && activeDraft && publishedVer.id !== activeDraft.id
      ? await compareCourseVersions(publishedVer.id, activeDraft.id)
      : null;

  res.json({ success: true, data: { course, activeDraft, publishedVer, qa, versionDiff } });
});

router.post(
  "/courses/:courseId/comments",
  validate({
    body: z.object({
      reviewId: z.string().min(1),
      targetType: z.enum(["COURSE", "WEEK", "MODULE", "LESSON", "READING", "VIDEO", "ASSIGNMENT", "PROJECT", "LIVE_SESSION"]),
      targetId: z.string().min(1),
      comment: z.string().trim().min(3).max(2000),
      severity: z.enum(["BLOCKER", "SUGGESTION"]).default("BLOCKER"),
    }),
  }),
  async (req, res) => {
    const input = body<{
      reviewId: string;
      targetType: string;
      targetId: string;
      comment: string;
      severity: "BLOCKER" | "SUGGESTION";
    }>(req);

    const created = await prisma.reviewComment.create({
      data: {
        courseReviewId: input.reviewId,
        targetType: input.targetType,
        targetId: input.targetId,
        comment: input.comment,
        severity: input.severity,
        authorId: req.user!.id,
      },
      include: { author: { select: { firstName: true, lastName: true } } },
    });
    res.status(201).json({ success: true, data: { comment: created } });
  },
);

router.post(
  "/courses/:courseId/compliance-exceptions",
  validate({
    body: z.object({
      courseVersionId: z.string().min(1),
      requirementId: z.string().min(1),
      reason: z.string().trim().min(5).max(1000),
    }),
  }),
  async (req, res) => {
    const { courseVersionId, requirementId, reason } = body<{
      courseVersionId: string;
      requirementId: string;
      reason: string;
    }>(req);

    const ex = await prisma.complianceException.upsert({
      where: { courseVersionId_requirementId: { courseVersionId, requirementId } },
      update: { reason, authorizedById: req.user!.id },
      create: { courseVersionId, requirementId, reason, authorizedById: req.user!.id },
    });
    const compliance = await evaluateBlueprintCompliance(courseVersionId);
    audit(req.user!.id, "compliance.exception_granted", "course", req.params.courseId, { requirementId, reason });
    res.status(201).json({ success: true, data: { exception: ex, compliance } });
  },
);

router.post(
  "/courses/:courseId/decision",
  validate({
    body: z.object({
      reviewId: z.string().min(1),
      decision: z.enum(["CHANGES_REQUESTED", "APPROVED"]),
      reason: z.string().trim().max(2000).optional(),
    }),
  }),
  async (req, res) => {
    const { reviewId, decision, reason } = body<{
      reviewId: string;
      decision: "CHANGES_REQUESTED" | "APPROVED";
      reason?: string;
    }>(req);

    const review = await prisma.courseReview.findUnique({
      where: { id: reviewId },
      include: {
        courseVersion: { include: { course: true } },
        comments: { where: { severity: "BLOCKER", isResolved: false } },
      },
    });
    if (!review || review.courseVersion.courseId !== req.params.courseId) {
      throw ApiError.notFound("Course review not found");
    }

    if (decision === "APPROVED") {
      const qa = await runCourseQualityAssurance(review.courseVersionId);
      if (!qa.canPublish) {
        throw ApiError.badRequest(
          `Cannot approve while QA blockers remain: ${qa.blockers.map((b) => b.message).slice(0, 2).join(" · ")}`,
          "QA_BLOCKED",
        );
      }
      if (review.comments.length > 0) {
        throw ApiError.badRequest("Resolve all BLOCKER review comments before approving", "OPEN_BLOCKERS");
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.courseReview.update({
        where: { id: review.id },
        data: { status: decision, reviewerId: req.user!.id, decidedAt: new Date() },
      });
      await tx.courseVersion.update({
        where: { id: review.courseVersionId },
        data: { status: decision },
      });
      await tx.course.update({
        where: { id: req.params.courseId },
        data: { lifecycleStatus: decision },
      });
      await tx.approvalHistory.create({
        data: {
          courseId: req.params.courseId,
          courseVersionId: review.courseVersionId,
          fromState: review.courseVersion.course.lifecycleStatus,
          toState: decision,
          actorId: req.user!.id,
          reason: reason ?? (decision === "APPROVED" ? "Approved by admin QA review" : "Changes requested"),
        },
      });
    });

    const mentors = await prisma.courseParticipant.findMany({
      where: { courseId: req.params.courseId, role: "MENTOR", status: "ACTIVE" },
      include: { user: { select: { id: true, email: true, firstName: true } } },
    });
    if (mentors.length > 0) {
      await dispatchNotificationEvent({
        eventType: decision === "APPROVED" ? "course.approved" : "course.changes_requested",
        recipients: mentors.map((m) => m.user),
        senderId: req.user!.id,
        courseId: req.params.courseId,
        title: decision === "APPROVED"
          ? `Course approved: ${review.courseVersion.course.title}`
          : `Changes requested: ${review.courseVersion.course.title}`,
        body: reason || (decision === "APPROVED" ? "Ready for catalog publication." : "Review admin feedback items and resubmit."),
        actionUrl: `/dashboard/mentor/courses/${review.courseVersion.course.slug}`,
        idempotencyScope: `review-decision:${review.id}:${decision}:${Date.now()}`,
      });
    }

    audit(req.user!.id, `course.${decision.toLowerCase()}`, "course", req.params.courseId, { reviewId });
    res.json({ success: true, data: { decision } });
  },
);

router.post(
  "/courses/:courseId/publish",
  validate({
    body: z.object({
      courseVersionId: z.string().min(1),
      migrationStrategy: z.enum(["NEW_ENROLLMENTS_ONLY", "SAFE_ADDITIVE_PRESERVE_PROGRESS", "OPT_IN"]).default("NEW_ENROLLMENTS_ONLY"),
    }),
  }),
  async (req, res) => {
    const { courseVersionId, migrationStrategy } = body<{
      courseVersionId: string;
      migrationStrategy: "NEW_ENROLLMENTS_ONLY" | "SAFE_ADDITIVE_PRESERVE_PROGRESS" | "OPT_IN";
    }>(req);

    const version = await prisma.courseVersion.findUnique({
      where: { id: courseVersionId },
      include: { course: true },
    });
    if (!version || version.courseId !== req.params.courseId) {
      throw ApiError.notFound("CourseVersion not found");
    }

    const qa = await runCourseQualityAssurance(version.id);
    if (!qa.canPublish) {
      throw ApiError.badRequest(
        `Publication blocked: ${qa.blockers.map((b) => b.message).slice(0, 3).join(" · ")}`,
        "QA_BLOCKED",
      );
    }

    const prevPublishedId = version.course.activePublishedVersionId;
    const diff = prevPublishedId && prevPublishedId !== version.id
      ? await compareCourseVersions(prevPublishedId, version.id)
      : null;

    await prisma.$transaction(async (tx) => {
      if (prevPublishedId && prevPublishedId !== version.id) {
        await tx.courseVersion.update({
          where: { id: prevPublishedId },
          data: { status: "ARCHIVED" },
        });
      }
      await tx.courseVersion.update({
        where: { id: version.id },
        data: { status: "PUBLISHED", publishedById: req.user!.id, publishedAt: new Date() },
      });
      await tx.course.update({
        where: { id: req.params.courseId },
        data: {
          status: "PUBLISHED",
          lifecycleStatus: "PUBLISHED",
          activePublishedVersionId: version.id,
        },
      });
      await tx.approvalHistory.create({
        data: {
          courseId: req.params.courseId,
          courseVersionId: version.id,
          fromState: version.course.lifecycleStatus,
          toState: "PUBLISHED",
          actorId: req.user!.id,
          reason: `Published CourseVersion v${version.versionNumber}`,
        },
      });

      if (prevPublishedId && prevPublishedId !== version.id && diff) {
        await tx.courseVersionMigration.create({
          data: {
            courseId: req.params.courseId,
            fromVersionId: prevPublishedId,
            toVersionId: version.id,
            strategy: migrationStrategy,
            diffReportJson: diff as never,
            authorizedById: req.user!.id,
          },
        });
        if (migrationStrategy === "SAFE_ADDITIVE_PRESERVE_PROGRESS") {
          await tx.courseParticipant.updateMany({
            where: {
              courseId: req.params.courseId,
              role: "LEARNER",
              status: "ACTIVE",
              courseVersionId: prevPublishedId,
            },
            data: { courseVersionId: version.id },
          });
        }
      } else {
        await tx.courseParticipant.updateMany({
          where: { courseId: req.params.courseId, role: "LEARNER", courseVersionId: null },
          data: { courseVersionId: version.id },
        });
      }
    });

    audit(req.user!.id, "course.version_published", "course", req.params.courseId, {
      courseVersionId: version.id,
      migrationStrategy,
    });
    res.json({ success: true, data: { publishedVersionId: version.id, diff } });
  },
);

export default router;
