import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, optionalAuth } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { getCourseAccess } from "../../lib/course-access.js";
import { signedUrl, fileExt } from "../../lib/storage.js";
import { config } from "../../config/env.js";
import { supabaseAdmin } from "../../lib/supabase.js";
import { evaluateParticipantCompletion } from "../../services/completion.service.js";
import { DEFAULT_COMPLETION_RULES } from "../../services/templates.service.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";

const router = Router();

// ── Public Certificate Verification ──────────────────────────────────

router.get("/certificates/verify/:certificateNumber", async (req, res) => {
  const code = req.params.certificateNumber.trim().toUpperCase();
  const certificate = await prisma.certificate.findUnique({
    where: { certificateNumber: code },
    include: {
      course: { select: { slug: true, category: true, level: true, durationHours: true, skillsGained: true } },
    },
  });
  if (!certificate) throw ApiError.notFound("Certificate not found");
  res.json({ success: true, data: { certificate } });
});

router.get("/certificates/mine", requireAuth, async (req, res) => {
  const certificates = await prisma.certificate.findMany({
    where: { userId: req.user!.id, revokedAt: null },
    orderBy: { issuedAt: "desc" },
    include: { course: { select: { slug: true, thumbnailUrl: true, category: true } } },
  });
  res.json({ success: true, data: { certificates } });
});

// ── Course Overview (Before Starting / Start or Continue Learning) ───

router.get("/courses/:slug/overview", optionalAuth, async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { slug: req.params.slug },
    include: {
      participants: {
        where: { role: "MENTOR", status: "ACTIVE" },
        include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, bio: true, educationLevel: true, institution: true } } },
      },
      chapters: {
        orderBy: { order: "asc" },
        include: {
          topics: {
            orderBy: { order: "asc" },
            include: {
              lessons: {
                where: { isPublished: true },
                orderBy: { order: "asc" },
                select: { id: true, title: true, type: true, unitType: true, estimatedMinutes: true, isMandatory: true },
              },
            },
          },
        },
      },
      versions: {
        where: { status: "PUBLISHED" },
        orderBy: { versionNumber: "desc" },
        take: 1,
        include: {
          blueprintVersion: { select: { versionNumber: true, completionRulesJson: true, metadataSnapshotJson: true } },
          projects: { select: { id: true, title: true, overview: true, difficulty: true, estimatedHours: true, objectives: true } },
          assignments: { select: { id: true, title: true, maxMarks: true, deadlineAt: true } },
        },
      },
    },
  });
  if (!course) throw ApiError.notFound("Course not found");

  const access = req.user ? await getCourseAccess(course.id, req.user) : null;
  if (course.status !== "PUBLISHED" && !access?.isStaff && !access?.isLearner) {
    throw ApiError.notFound("Course not found");
  }

  let participantProgress = null;
  let certificate = null;
  if (req.user && access?.isLearner) {
    const p = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId: course.id, userId: req.user.id } },
      include: { certificate: true },
    });
    if (p) {
      participantProgress = await evaluateParticipantCompletion(p.id, { issueCertificateIfEligible: false });
      certificate = p.certificate;
    }
  }

  const activeVersion = course.versions[0] ?? null;
  const intro = (activeVersion?.introJson ?? {}) as Record<string, unknown>;
  let introVideoPlaybackUrl: string | null = typeof intro.introVideoUrl === "string" ? intro.introVideoUrl : null;
  if (!introVideoPlaybackUrl && typeof intro.introVideoPath === "string" && intro.introVideoPath) {
    introVideoPlaybackUrl = await signedUrl(intro.introVideoPath).catch(() => null);
  }

  res.json({
    success: true,
    data: {
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        category: course.category,
        subcategory: course.subcategory,
        level: course.level,
        language: course.language,
        durationHours: course.durationHours,
        expectedWeeklyHours: course.expectedWeeklyHours,
        learningOutcomes: course.learningOutcomes,
        skillsGained: course.skillsGained,
        prerequisites: course.prerequisites,
        targetAudience: course.targetAudience,
        recommendedTools: course.recommendedTools,
        careerRelevance: course.careerRelevance,
        thumbnailUrl: course.thumbnailUrl,
        pricePaise: course.pricePaise,
        currency: course.currency,
        status: course.status,
      },
      mentors: course.participants.map((m) => m.user),
      intro: { ...intro, introVideoPlaybackUrl },
      completionRules: activeVersion?.blueprintVersion.completionRulesJson ?? DEFAULT_COMPLETION_RULES,
      projects: activeVersion?.projects ?? [],
      assignmentsCount: activeVersion?.assignments.length ?? 0,
      chapters: course.chapters,
      access,
      progress: participantProgress,
      certificate,
    },
  });
});

// ── 3-Pane Dedicated Course Player Payload ───────────────────────────

router.get("/courses/:slug/player", requireAuth, async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { slug: req.params.slug },
    include: {
      participants: {
        where: { role: "MENTOR", status: "ACTIVE" },
        include: { user: { select: { id: true, firstName: true, lastName: true, avatarUrl: true, bio: true } } },
      },
    },
  });
  if (!course) throw ApiError.notFound("Course not found");

  const access = await getCourseAccess(course.id, req.user!);
  if (!access.canRead) throw ApiError.forbidden("Enroll in this course to access the player");

  const participant = access.isLearner
    ? await prisma.courseParticipant.findUnique({
        where: { courseId_userId: { courseId: course.id, userId: req.user!.id } },
        include: {
          progress: { select: { lessonId: true } },
          videoProgress: true,
          assignmentSubmissions: { orderBy: { attemptNumber: "desc" }, include: { evaluationResults: true } },
          projectSubmissions: { orderBy: { attemptNumber: "desc" }, include: { evaluationResults: true } },
          certificate: true,
        },
      })
    : null;

  const targetVersionId =
    participant?.courseVersionId ??
    course.activePublishedVersionId ??
    (await prisma.courseVersion.findFirst({ where: { courseId: course.id }, orderBy: { versionNumber: "desc" }, select: { id: true } }))?.id ??
    null;

  const courseVersion = targetVersionId
    ? await prisma.courseVersion.findUnique({
        where: { id: targetVersionId },
        include: {
          blueprintVersion: {
            include: {
              weeks: {
                orderBy: { weekNumber: "asc" },
                include: {
                  modules: {
                    orderBy: { order: "asc" },
                    include: { requirements: { orderBy: { order: "asc" } } },
                  },
                },
              },
            },
          },
          assignments: {
            where: access.isStaff ? undefined : { isPublished: true },
            orderBy: { createdAt: "asc" },
            include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } },
          },
          projects: {
            where: access.isStaff ? undefined : { isPublished: true },
            orderBy: { createdAt: "asc" },
            include: {
              milestones: { orderBy: { order: "asc" } },
              rubric: { include: { criteria: { orderBy: { order: "asc" } } } },
            },
          },
          meetings: {
            where: {
              status: { not: "CANCELLED" },
              ...(!access.isStaff ? { OR: [{ sessionKind: "COHORT_CLASS" }, { learnerUserId: req.user!.id }] } : {}),
            },
            orderBy: { scheduledAt: "asc" },
          },
        },
      })
    : null;

  const chapters = await prisma.chapter.findMany({
    where: { courseId: course.id },
    orderBy: { order: "asc" },
    include: {
      topics: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            where: {
              ...(access.isStaff ? {} : { isPublished: true }),
              ...(targetVersionId ? { OR: [{ courseVersionId: targetVersionId }, { courseVersionId: null }] } : {}),
            },
            orderBy: { order: "asc" },
            include: {
              readingContent: true,
              videoContent: true,
              resources: { select: { id: true, title: true, kind: true, url: true, storagePath: true } },
              resourceArticle: { select: { id: true, slug: true, title: true, content: true, estimatedMinutes: true } },
              assignments: {
                where: access.isStaff ? undefined : { isPublished: true },
                include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } },
              },
              meetings: {
                where: {
                  status: { not: "CANCELLED" },
                  ...(!access.isStaff ? { OR: [{ sessionKind: "COHORT_CLASS" }, { learnerUserId: req.user!.id }] } : {}),
                },
                orderBy: { scheduledAt: "asc" },
              },
            },
          },
        },
      },
    },
  });

  // Sign private video URLs on the fly cleanly
  const lessonsWithSignedMedia = await Promise.all(
    chapters.map(async (ch) => ({
      ...ch,
      topics: await Promise.all(
        ch.topics.map(async (top) => ({
          ...top,
          lessons: await Promise.all(
            top.lessons.map(async (l) => {
              const privateKey = l.videoContent?.videoPath ?? l.videoPath;
              const videoSignedUrl = privateKey ? await signedUrl(privateKey).catch(() => null) : null;
              return {
                ...l,
                videoPlaybackUrl: videoSignedUrl ?? l.videoContent?.externalUrl ?? l.contentUrl ?? null,
              };
            }),
          ),
        })),
      ),
    })),
  );

  const completion = participant
    ? await evaluateParticipantCompletion(participant.id, { issueCertificateIfEligible: false })
    : null;

  const intro = (courseVersion?.introJson ?? {}) as Record<string, unknown>;
  let introVideoPlaybackUrl: string | null = typeof intro.introVideoUrl === "string" ? intro.introVideoUrl : null;
  if (!introVideoPlaybackUrl && typeof intro.introVideoPath === "string" && intro.introVideoPath) {
    introVideoPlaybackUrl = await signedUrl(intro.introVideoPath).catch(() => null);
  }

  res.json({
    success: true,
    data: {
      course: {
        id: course.id,
        slug: course.slug,
        title: course.title,
        description: course.description,
        category: course.category,
        level: course.level,
        learningOutcomes: course.learningOutcomes,
        skillsGained: course.skillsGained,
        prerequisites: course.prerequisites,
        durationHours: course.durationHours,
        recommendedTools: course.recommendedTools,
      },
      access,
      isPreview: access.isStaff && !access.isLearner,
      mentors: course.participants.map((m) => m.user),
      intro: { ...intro, introVideoPlaybackUrl },
      versionNumber: courseVersion?.versionNumber ?? 1,
      completionRules: courseVersion?.blueprintVersion.completionRulesJson ?? DEFAULT_COMPLETION_RULES,
      chapters: lessonsWithSignedMedia,
      assignments: courseVersion?.assignments ?? [],
      projects: courseVersion?.projects ?? [],
      meetings: courseVersion?.meetings ?? [],
      completedLessonIds: participant ? participant.progress.map((p) => p.lessonId) : [],
      videoProgress: participant ? participant.videoProgress : [],
      assignmentSubmissions: participant ? participant.assignmentSubmissions : [],
      projectSubmissions: participant ? participant.projectSubmissions : [],
      completion,
      certificate: participant?.certificate ?? null,
    },
  });
});

// ── Video Progress Persistence & Completion Rule Enforcement ─────────

router.put(
  "/lessons/:lessonId/video-progress",
  requireAuth,
  validate({
    body: z.object({
      lastPositionSeconds: z.number().min(0),
      watchedSeconds: z.number().min(0),
      durationSeconds: z.number().min(1),
    }),
  }),
  async (req, res) => {
    const lesson = await prisma.lesson.findUnique({ where: { id: req.params.lessonId } });
    if (!lesson) throw ApiError.notFound("Lesson not found");

    const participant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId: lesson.courseId, userId: req.user!.id } },
      include: { courseVersion: { include: { blueprintVersion: { select: { completionRulesJson: true } } } } },
    });
    if (!participant || participant.role !== "LEARNER") {
      return res.json({ success: true, data: { skippedPreview: true } });
    }

    const { lastPositionSeconds, watchedSeconds, durationSeconds } = body<{
      lastPositionSeconds: number;
      watchedSeconds: number;
      durationSeconds: number;
    }>(req);

    const existing = await prisma.videoProgress.findUnique({
      where: { participantId_lessonId: { participantId: participant.id, lessonId: lesson.id } },
    });
    const bestWatched = Math.max(existing?.watchedSeconds ?? 0, watchedSeconds);
    const pct = Math.min(100, Math.round((bestWatched / durationSeconds) * 100));

    const rulesRaw = (participant.courseVersion?.blueprintVersion.completionRulesJson ?? {}) as { minVideoWatchPct?: number };
    const threshold = rulesRaw.minVideoWatchPct ?? DEFAULT_COMPLETION_RULES.minVideoWatchPct;
    const isCompleted = pct >= threshold;

    const vp = await prisma.videoProgress.upsert({
      where: { participantId_lessonId: { participantId: participant.id, lessonId: lesson.id } },
      update: { lastPositionSeconds, watchedSeconds: bestWatched, completionPct: pct, isCompleted },
      create: { participantId: participant.id, lessonId: lesson.id, lastPositionSeconds, watchedSeconds: bestWatched, completionPct: pct, isCompleted },
    });

    if (isCompleted) {
      await prisma.lessonProgress.upsert({
        where: { participantId_lessonId: { participantId: participant.id, lessonId: lesson.id } },
        update: {},
        create: { participantId: participant.id, lessonId: lesson.id },
      });
    }

    const completion = await evaluateParticipantCompletion(participant.id, { issueCertificateIfEligible: isCompleted });
    res.json({ success: true, data: { videoProgress: vp, completion } });
  },
);

router.post("/lessons/:lessonId/complete", requireAuth, async (req, res) => {
  const lesson = await prisma.lesson.findUnique({ where: { id: req.params.lessonId } });
  if (!lesson || !lesson.isPublished) throw ApiError.notFound("Lesson not found");

  const participant = await prisma.courseParticipant.findUnique({
    where: { courseId_userId: { courseId: lesson.courseId, userId: req.user!.id } },
  });
  if (!participant || participant.role !== "LEARNER") {
    return res.json({ success: true, data: { skippedPreview: true } });
  }

  await prisma.lessonProgress.upsert({
    where: { participantId_lessonId: { participantId: participant.id, lessonId: lesson.id } },
    update: {},
    create: { participantId: participant.id, lessonId: lesson.id },
  });

  const completion = await evaluateParticipantCompletion(participant.id, { issueCertificateIfEligible: true });
  res.json({ success: true, data: { completion } });
});

// ── Private Submission File Signed Uploads ───────────────────────────

router.post(
  "/submissions/sign-upload",
  requireAuth,
  validate({
    body: z.object({
      courseId: z.string().min(1),
      filename: z.string().min(1).max(200),
      sizeBytes: z.number().int().positive(),
    }),
  }),
  async (req, res) => {
    const { courseId, filename, sizeBytes } = body<{ courseId: string; filename: string; sizeBytes: number }>(req);
    const access = await getCourseAccess(courseId, req.user!);
    if (!access.canRead) throw ApiError.forbidden("Enroll in this course first");
    const ext = fileExt(filename);
    if (!ext) throw ApiError.badRequest("File type not allowed");
    if (sizeBytes > config.limits.maxUploadBytes * 4) throw ApiError.badRequest("Submission file too large");

    const storagePath = `submissions/${courseId}/${req.user!.id}/${randomUUID()}${ext}`;
    const { data, error } = await supabaseAdmin()
      .storage.from(config.supabase.privateBucket)
      .createSignedUploadUrl(storagePath);
    if (error || !data) throw ApiError.badRequest(`Upload signing failed: ${error?.message ?? "storage error"}`);

    res.json({ success: true, data: { uploadUrl: data.signedUrl, storagePath, token: data.token } });
  },
);

router.get("/submissions/file-url", requireAuth, validate({ query: z.object({ path: z.string().min(5) }) }), async (req, res) => {
  const path = (req.query as { path: string }).path;
    const parts = path.split("/");
    const courseId = parts[1];
    const ownerId = parts[2];
    if (parts[0] !== "submissions" || parts.length < 3 || !courseId || !ownerId) {
      throw ApiError.badRequest("Invalid submission file path");
    }
    const access = await getCourseAccess(courseId, req.user!);
  if (!access.isStaff && ownerId !== req.user!.id) {
    throw ApiError.forbidden("You cannot view another learner's private submission");
  }
  const url = await signedUrl(path);
  res.json({ success: true, data: { url } });
});

// ── Assignment Submissions ───────────────────────────────────────────

router.post(
  "/assignments/:assignmentId/submissions",
  requireAuth,
  validate({
    body: z.object({
      mode: z.enum(["DRAFT", "SUBMIT"]),
      textContent: z.string().max(30000).nullable().optional(),
      submissionUrl: z.string().url().nullable().optional(),
      repoUrl: z.string().url().nullable().optional(),
      attachmentPaths: z.array(z.string().max(400)).max(10).default([]),
    }),
  }),
  async (req, res) => {
    const assignment = await prisma.assignment.findUnique({
      where: { id: req.params.assignmentId },
      include: { courseVersion: { select: { courseId: true, course: { select: { title: true, slug: true } } } } },
    });
    if (!assignment) throw ApiError.notFound("Assignment not found");

    const participant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId: assignment.courseVersion.courseId, userId: req.user!.id } },
    });
    if (!participant || participant.role !== "LEARNER") {
      throw ApiError.forbidden("Only enrolled learners can submit assignments");
    }

    const input = body<{
      mode: "DRAFT" | "SUBMIT";
      textContent?: string | null;
      submissionUrl?: string | null;
      repoUrl?: string | null;
      attachmentPaths: string[];
    }>(req);

    const now = new Date();
    if (input.mode === "SUBMIT" && assignment.deadlineAt && assignment.latePolicy === "BLOCK" && now > assignment.deadlineAt) {
      throw ApiError.badRequest("The deadline for this assignment has passed", "DEADLINE_EXPIRED");
    }

    const existingAttempts = await prisma.assignmentSubmission.findMany({
      where: { assignmentId: assignment.id, learnerParticipantId: participant.id },
      orderBy: { attemptNumber: "desc" },
    });

    const latestDraft = existingAttempts.find((s) => s.status === "DRAFT");
    const submittedAttempts = existingAttempts.filter((s) => s.status !== "DRAFT");

    if (input.mode === "SUBMIT" && submittedAttempts.length > 0 && !assignment.allowResubmission) {
      throw ApiError.conflict("Resubmission is disabled for this assignment", "RESUBMISSION_DISABLED");
    }
    if (input.mode === "SUBMIT" && submittedAttempts.length >= assignment.maxAttempts) {
      throw ApiError.conflict(`Maximum attempts (${assignment.maxAttempts}) reached`, "MAX_ATTEMPTS");
    }

    let submission;
    if (latestDraft) {
      submission = await prisma.assignmentSubmission.update({
        where: { id: latestDraft.id },
        data: {
          status: input.mode === "SUBMIT" ? "SUBMITTED" : "DRAFT",
          textContent: input.textContent ?? null,
          submissionUrl: input.submissionUrl ?? null,
          repoUrl: input.repoUrl ?? null,
          attachmentPaths: input.attachmentPaths,
          ...(input.mode === "SUBMIT" ? { submittedAt: now } : {}),
        },
      });
    } else {
      submission = await prisma.assignmentSubmission.create({
        data: {
          assignmentId: assignment.id,
          learnerParticipantId: participant.id,
          attemptNumber: (existingAttempts[0]?.attemptNumber ?? 0) + 1,
          status: input.mode === "SUBMIT" ? "SUBMITTED" : "DRAFT",
          textContent: input.textContent ?? null,
          submissionUrl: input.submissionUrl ?? null,
          repoUrl: input.repoUrl ?? null,
          attachmentPaths: input.attachmentPaths,
          ...(input.mode === "SUBMIT" ? { submittedAt: now } : {}),
        },
      });
    }

    let completion = null;
    if (input.mode === "SUBMIT") {
      completion = await evaluateParticipantCompletion(participant.id, { issueCertificateIfEligible: false });
      const mentors = await prisma.courseParticipant.findMany({
        where: { courseId: assignment.courseVersion.courseId, role: "MENTOR", status: "ACTIVE" },
        include: { user: { select: { id: true, email: true, firstName: true } } },
      });
      if (mentors.length > 0) {
        await dispatchNotificationEvent({
          eventType: "submission.received",
          recipients: mentors.map((m) => m.user),
          senderId: req.user!.id,
          courseId: assignment.courseVersion.courseId,
          title: `New assignment submission: ${assignment.title}`,
          body: `${req.user!.email} submitted "${assignment.title}".`,
          actionUrl: `/dashboard/mentor/courses/${assignment.courseVersion.course.slug}`,
          idempotencyScope: `assign-sub:${submission.id}`,
        });
      }
    }

    res.status(201).json({ success: true, data: { submission, completion } });
  },
);

// ── Project Milestone & Capstone Submissions ─────────────────────────

router.post(
  "/projects/:projectId/submissions",
  requireAuth,
  validate({
    body: z.object({
      milestoneId: z.string().nullable().optional(),
      mode: z.enum(["DRAFT", "SUBMIT"]),
      notes: z.string().max(20000).nullable().optional(),
      linksJson: z.record(z.string(), z.string()).nullable().optional(),
      attachmentPaths: z.array(z.string().max(400)).max(15).default([]),
    }),
  }),
  async (req, res) => {
    const project = await prisma.project.findUnique({
      where: { id: req.params.projectId },
      include: { courseVersion: { select: { courseId: true, course: { select: { slug: true, title: true } } } } },
    });
    if (!project) throw ApiError.notFound("Project not found");

    const participant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId: project.courseVersion.courseId, userId: req.user!.id } },
    });
    if (!participant || participant.role !== "LEARNER") {
      throw ApiError.forbidden("Only enrolled learners can submit projects");
    }

    const input = body<{
      milestoneId?: string | null;
      mode: "DRAFT" | "SUBMIT";
      notes?: string | null;
      linksJson?: Record<string, string> | null;
      attachmentPaths: string[];
    }>(req);

    const targetMilestoneId = input.milestoneId ?? null;
    const existing = await prisma.projectSubmission.findMany({
      where: { projectId: project.id, milestoneId: targetMilestoneId, learnerParticipantId: participant.id },
      orderBy: { attemptNumber: "desc" },
    });
    const draft = existing.find((s) => s.status === "DRAFT");
    const acceptedAlready = existing.some((s) => s.status === "ACCEPTED");
    if (acceptedAlready && input.mode === "SUBMIT") {
      throw ApiError.conflict("This project milestone is already accepted", "ALREADY_ACCEPTED");
    }

    const now = new Date();
    const submission = draft
      ? await prisma.projectSubmission.update({
          where: { id: draft.id },
          data: {
            status: input.mode === "SUBMIT" ? "SUBMITTED" : "DRAFT",
            notes: input.notes ?? null,
            linksJson: (input.linksJson ?? null) as never,
            attachmentPaths: input.attachmentPaths,
            ...(input.mode === "SUBMIT" ? { submittedAt: now } : {}),
          },
        })
      : await prisma.projectSubmission.create({
          data: {
            projectId: project.id,
            milestoneId: targetMilestoneId,
            learnerParticipantId: participant.id,
            attemptNumber: (existing[0]?.attemptNumber ?? 0) + 1,
            status: input.mode === "SUBMIT" ? "SUBMITTED" : "DRAFT",
            notes: input.notes ?? null,
            linksJson: (input.linksJson ?? null) as never,
            attachmentPaths: input.attachmentPaths,
            ...(input.mode === "SUBMIT" ? { submittedAt: now } : {}),
          },
        });

    if (input.mode === "SUBMIT") {
      const mentors = await prisma.courseParticipant.findMany({
        where: { courseId: project.courseVersion.courseId, role: "MENTOR", status: "ACTIVE" },
        include: { user: { select: { id: true, email: true, firstName: true } } },
      });
      if (mentors.length > 0) {
        await dispatchNotificationEvent({
          eventType: "submission.received",
          recipients: mentors.map((m) => m.user),
          senderId: req.user!.id,
          courseId: project.courseVersion.courseId,
          title: `Project submission: ${project.title}`,
          body: `${req.user!.email} submitted work on ${project.title}.`,
          actionUrl: `/dashboard/mentor/courses/${project.courseVersion.course.slug}`,
          idempotencyScope: `proj-sub:${submission.id}`,
        });
      }
    }

    res.status(201).json({ success: true, data: { submission } });
  },
);

// ── Live Session Join Eligibility & Attendance ───────────────────────

router.post("/meetings/:meetingId/join", requireAuth, async (req, res) => {
  const meeting = await prisma.liveMeeting.findUnique({ where: { id: req.params.meetingId } });
  if (!meeting) throw ApiError.notFound("Session not found");
  const access = await getCourseAccess(meeting.courseId, req.user!);
  if (!access.canRead) throw ApiError.forbidden("You are not enrolled in this course");
  if (meeting.status === "CANCELLED") throw ApiError.badRequest("This session was cancelled");

  const nowMs = Date.now();
  const startMs = meeting.scheduledAt.getTime();
  const endMs = startMs + meeting.durationMin * 60000;
  const joinWindowOpen = nowMs >= startMs - 30 * 60000 && nowMs <= endMs + 60 * 60000;

  if (!access.isStaff && !meeting.isLinkShared && !joinWindowOpen) {
    throw ApiError.badRequest("Session join window opens 30 minutes before start", "SESSION_NOT_OPEN");
  }
  if (!meeting.meetingUrl) throw ApiError.badRequest("Meeting link has not been posted yet");

  if (access.isLearner) {
    await prisma.sessionAttendance.upsert({
      where: { meetingId_userId: { meetingId: meeting.id, userId: req.user!.id } },
      update: { status: "ATTENDED" },
      create: { meetingId: meeting.id, userId: req.user!.id, status: "ATTENDED" },
    });
    const participant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId: meeting.courseId, userId: req.user!.id } },
      select: { id: true },
    });
    if (participant) {
      await evaluateParticipantCompletion(participant.id, { issueCertificateIfEligible: true }).catch(() => undefined);
    }
  }

  res.json({ success: true, data: { meetingUrl: meeting.meetingUrl } });
});

// ── Learner Personal Analytics ───────────────────────────────────────

router.get("/my-analytics", requireAuth, async (req, res) => {
  const userId = req.user!.id;
  const participations = await prisma.courseParticipant.findMany({
    where: { userId, role: "LEARNER" },
    include: {
      course: { select: { id: true, slug: true, title: true, skillsGained: true } },
      progressSnapshot: true,
      certificate: true,
      assignmentSubmissions: {
        where: { status: { in: ["GRADED", "ACCEPTED"] } },
        include: { assignment: { select: { title: true, maxMarks: true, deadlineAt: true } } },
      },
      projectSubmissions: {
        where: { status: { in: ["ACCEPTED", "GRADED", "REVISION_REQUESTED", "SUBMITTED"] } },
        include: { project: { select: { title: true } }, milestone: { select: { title: true } } },
      },
    },
  });

  const skillsAcquired = [
    ...new Set(
      participations
        .filter((p) => p.progressPct >= 50 || p.certificate)
        .flatMap((p) => p.course.skillsGained),
    ),
  ];

  res.json({ success: true, data: { courses: participations, skillsAcquired } });
});

export default router;
