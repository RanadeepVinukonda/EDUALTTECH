import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../lib/audit.js";
import { getCourseAccess } from "../../lib/course-access.js";
import { config } from "../../config/env.js";
import { supabaseAdmin } from "../../lib/supabase.js";
import { fileExt, signedUrl, removePrivate } from "../../lib/storage.js";
import { processRichTextDoc } from "../../lib/rich-text.js";
import { evaluateBlueprintCompliance } from "../../services/compliance.service.js";
import { runCourseQualityAssurance } from "../../services/qa.service.js";
import { validateRubricCriteria, calculateWeightedEvaluation } from "../../services/rubric.service.js";
import { evaluateParticipantCompletion } from "../../services/completion.service.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";
import type { LessonType } from "@prisma/client";

const router = Router();
router.use(requireAuth);

function unitToLessonType(types: string[]): LessonType {
  if (types.includes("PROJECT")) return "PROJECT";
  if (types.includes("VIDEO") && !types.includes("READING")) return "VIDEO";
  return "READING";
}

async function ensureDraftCourseVersion(courseId: string, actorId: string) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      title: true,
      activeBlueprintVersionId: true,
      blueprint: {
        include: {
          versions: { where: { status: "PUBLISHED" }, orderBy: { versionNumber: "desc" }, take: 1 },
        },
      },
      versions: { orderBy: { versionNumber: "desc" }, take: 1 },
    },
  });
  if (!course) throw ApiError.notFound("Course not found");

  const bvId = course.activeBlueprintVersionId ?? course.blueprint?.versions[0]?.id;
  if (!bvId) {
    throw ApiError.badRequest("This course does not have a published blueprint yet", "BLUEPRINT_MISSING");
  }

  const latest = course.versions[0];
  if (latest && ["DRAFT", "CHANGES_REQUESTED"].includes(latest.status)) {
    return latest;
  }

  const nextNumber = (latest?.versionNumber ?? 0) + 1;
  const bv = await prisma.blueprintVersion.findUnique({
    where: { id: bvId },
    include: {
      weeks: {
        orderBy: { weekNumber: "asc" },
        include: {
          modules: {
            orderBy: { order: "asc" },
            include: { requirements: { orderBy: { order: "asc" }, include: { projectSpec: true } } },
          },
        },
      },
    },
  });
  if (!bv) throw ApiError.notFound("Blueprint version not found");

  const created = await prisma.courseVersion.create({
    data: {
      courseId,
      blueprintVersionId: bvId,
      versionNumber: nextNumber,
      status: "DRAFT",
      introJson: (latest?.introJson ?? {}) as never,
      createdById: actorId,
    },
  });

  // Ensure Chapter/Topic/Lesson scaffold tracks this CourseVersion
  const existingChapters = await prisma.chapter.count({ where: { courseId } });
  if (existingChapters === 0) {
    for (const w of bv.weeks) {
      const ch = await prisma.chapter.create({
        data: { courseId, title: w.title, summary: w.summary, order: w.weekNumber },
      });
      for (let mi = 0; mi < w.modules.length; mi += 1) {
        const mod = w.modules[mi]!;
        const topic = await prisma.topic.create({
          data: { courseId, chapterId: ch.id, title: mod.title, summary: mod.description, order: mi + 1 },
        });
        for (let ri = 0; ri < mod.requirements.length; ri += 1) {
          const req = mod.requirements[ri]!;
          await prisma.lesson.create({
            data: {
              courseId,
              topicId: topic.id,
              courseVersionId: created.id,
              blueprintRequirementId: req.id,
              title: req.title,
              type: unitToLessonType(req.requiredContentTypes),
              unitType: req.requiredContentTypes[0] ?? "READING",
              learningObjective: req.learningObjective,
              estimatedMinutes: req.expectedMinutes,
              isMandatory: req.isMandatory,
              isPublished: false,
              order: ri + 1,
              createdById: actorId,
            },
          });
        }
      }
    }
  } else {
    // Link unversioned lessons matching blueprint requirement titles/IDs into new draft
    await prisma.lesson.updateMany({
      where: { courseId, courseVersionId: null },
      data: { courseVersionId: created.id },
    });
  }

  return created;
}

// ── Mentor Assignment Inbox & Response ───────────────────────────────

router.get("/assignments", async (req, res) => {
  const userId = req.user!.id;
  const rows = await prisma.courseParticipant.findMany({
    where: { userId, role: "MENTOR", status: "ACTIVE" },
    orderBy: { enrolledAt: "desc" },
    include: {
      course: {
        include: {
          blueprint: {
            include: {
              versions: { where: { status: "PUBLISHED" }, orderBy: { versionNumber: "desc" }, take: 1 },
            },
          },
          versions: { orderBy: { versionNumber: "desc" }, take: 1 },
          _count: {
            select: {
              participants: { where: { role: "LEARNER", status: "ACTIVE" } },
            },
          },
        },
      },
    },
  });

  const assignments = await Promise.all(
    rows.map(async (row) => {
      const activeVersion = row.course.versions[0] ?? null;
      let complianceSummary: { completionPct: number; missingCount: number; totalRequirements: number } | null = null;
      let pendingSubmissionsCount = 0;

      if (activeVersion && (!row.mentorOfferStatus || row.mentorOfferStatus === "ACCEPTED")) {
        try {
          const rep = await evaluateBlueprintCompliance(activeVersion.id);
          complianceSummary = {
            completionPct: rep.completionPct,
            missingCount: rep.missingCount + rep.invalidCount,
            totalRequirements: rep.totalRequirements,
          };
        } catch {
          complianceSummary = null;
        }
        const [aSub, pSub] = await Promise.all([
          prisma.assignmentSubmission.count({
            where: {
              assignment: { courseVersionId: activeVersion.id },
              status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
            },
          }),
          prisma.projectSubmission.count({
            where: {
              project: { courseVersionId: activeVersion.id },
              status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
            },
          }),
        ]);
        pendingSubmissionsCount = aSub + pSub;
      }

      return {
        participantId: row.id,
        mentorOfferStatus: row.mentorOfferStatus ?? "ACCEPTED",
        mentorRespondedAt: row.mentorRespondedAt,
        course: {
          id: row.course.id,
          slug: row.course.slug,
          title: row.course.title,
          category: row.course.category,
          level: row.course.level,
          thumbnailUrl: row.course.thumbnailUrl,
          lifecycleStatus: row.course.lifecycleStatus,
          status: row.course.status,
          learnersCount: row.course._count.participants,
        },
        activeVersion,
        complianceSummary,
        pendingSubmissionsCount,
      };
    }),
  );

  res.json({ success: true, data: { assignments } });
});

router.post(
  "/assignments/:courseId/respond",
  validate({ body: z.object({ action: z.enum(["ACCEPT", "DECLINE"]), note: z.string().trim().max(500).optional() }) }),
  async (req, res) => {
    const { action, note } = body<{ action: "ACCEPT" | "DECLINE"; note?: string }>(req);
    const { courseId } = req.params;
    const userId = req.user!.id;

    const participant = await prisma.courseParticipant.findUnique({
      where: { courseId_userId: { courseId, userId } },
      include: { course: { select: { id: true, title: true, slug: true, lifecycleStatus: true, createdById: true } } },
    });
    if (!participant || participant.role !== "MENTOR" || participant.status !== "ACTIVE") {
      throw ApiError.forbidden("You do not have an active mentor assignment for this course");
    }

    if (action === "DECLINE") {
      await prisma.$transaction(async (tx) => {
        await tx.courseParticipant.update({
          where: { id: participant.id },
          data: { mentorOfferStatus: "DECLINED", mentorRespondedAt: new Date(), status: "DROPPED" },
        });
        await tx.course.update({
          where: { id: courseId },
          data: { lifecycleStatus: "BLUEPRINT_PUBLISHED" },
        });
        await tx.approvalHistory.create({
          data: {
            courseId,
            fromState: participant.course.lifecycleStatus,
            toState: "BLUEPRINT_PUBLISHED",
            actorId: userId,
            reason: note || "Mentor declined assignment",
          },
        });
      });
      audit(userId, "mentor.assignment_declined", "course", courseId, { note });
      return res.json({ success: true, data: { status: "DECLINED" } });
    }

    await prisma.$transaction(async (tx) => {
      await tx.courseParticipant.update({
        where: { id: participant.id },
        data: { mentorOfferStatus: "ACCEPTED", mentorRespondedAt: new Date() },
      });
      await tx.course.update({
        where: { id: courseId },
        data: { lifecycleStatus: "MENTOR_ACCEPTED" },
      });
      await tx.approvalHistory.create({
        data: {
          courseId,
          fromState: participant.course.lifecycleStatus,
          toState: "MENTOR_ACCEPTED",
          actorId: userId,
          reason: note || "Mentor accepted course blueprint assignment",
        },
      });
    });

    const draftVersion = await ensureDraftCourseVersion(courseId, userId);

    const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true, email: true } });
    if (admins.length > 0) {
      await dispatchNotificationEvent({
        eventType: "admin.alert",
        recipients: admins.map((a) => ({ userId: a.id, email: a.email })),
        senderId: userId,
        courseId,
        title: "Mentor accepted blueprint",
        body: `${req.user!.email} accepted the assignment for ${participant.course.title}.`,
        actionUrl: `/dashboard/admin/courses/${participant.course.id}`,
        idempotencyScope: `mentor-accept:${courseId}:${userId}`,
      });
    }

    audit(userId, "mentor.assignment_accepted", "course", courseId, { courseVersionId: draftVersion.id });
    res.json({ success: true, data: { status: "ACCEPTED", courseVersionId: draftVersion.id } });
  },
);

// ── Course Creation Studio Workspace Payload ─────────────────────────

router.get("/courses/:courseId/studio", async (req, res) => {
  const access = await getCourseAccess(req.params.courseId, req.user!);
  if (!access.isStaff && !access.isPendingMentor) {
    throw ApiError.forbidden("Mentor or admin access required");
  }

  const course = await prisma.course.findUnique({
    where: { id: req.params.courseId },
    include: {
      participants: {
        where: { role: "MENTOR" },
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true, bio: true } } },
      },
      blueprint: {
        include: {
          versions: {
            where: { status: "PUBLISHED" },
            orderBy: { versionNumber: "desc" },
            take: 1,
            include: {
              weeks: {
                orderBy: { weekNumber: "asc" },
                include: {
                  modules: {
                    orderBy: { order: "asc" },
                    include: {
                      requirements: {
                        orderBy: { order: "asc" },
                        include: { projectSpec: true },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!course) throw ApiError.notFound("Course not found");

  if (access.isPendingMentor && !access.isAdmin) {
    return res.json({
      success: true,
      data: {
        pendingAcceptance: true,
        course: {
          id: course.id,
          slug: course.slug,
          title: course.title,
          description: course.description,
          category: course.category,
          level: course.level,
          learningOutcomes: course.learningOutcomes,
          prerequisites: course.prerequisites,
          lifecycleStatus: course.lifecycleStatus,
        },
        blueprintVersion: course.blueprint?.versions[0] ?? null,
      },
    });
  }

  const draftVersion = await ensureDraftCourseVersion(course.id, req.user!.id);

  const [fullVersion, compliance, qa] = await Promise.all([
    prisma.courseVersion.findUnique({
      where: { id: draftVersion.id },
      include: {
        lessons: {
          orderBy: [{ topic: { chapter: { order: "asc" } } }, { topic: { order: "asc" } }, { order: "asc" }],
          include: {
            topic: { select: { id: true, title: true, chapterId: true, chapter: { select: { id: true, title: true, order: true } } } },
            readingContent: {
              select: {
                id: true, richJson: true, sanitizedHtml: true, tocJson: true, wordCount: true,
                readingMinutes: true, draftJson: true, lastAutosavedAt: true, versionNumber: true,
              },
            },
            videoContent: true,
            resources: true,
            meetings: { orderBy: { scheduledAt: "asc" } },
            assignments: { include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } } },
          },
        },
        assignments: {
          orderBy: { createdAt: "asc" },
          include: {
            rubric: { include: { criteria: { orderBy: { order: "asc" } } } },
            _count: { select: { submissions: true } },
          },
        },
        projects: {
          orderBy: { createdAt: "asc" },
          include: {
            milestones: { orderBy: { order: "asc" } },
            rubric: { include: { criteria: { orderBy: { order: "asc" } } } },
            _count: { select: { submissions: true } },
          },
        },
        meetings: { orderBy: { scheduledAt: "asc" } },
        reviews: {
          orderBy: { submittedAt: "desc" },
          take: 5,
          include: {
            reviewer: { select: { firstName: true, lastName: true } },
            comments: {
              orderBy: { createdAt: "asc" },
              include: { author: { select: { firstName: true, lastName: true } } },
            },
          },
        },
      },
    }),
    evaluateBlueprintCompliance(draftVersion.id),
    runCourseQualityAssurance(draftVersion.id),
  ]);

  res.json({
    success: true,
    data: {
      pendingAcceptance: false,
      course,
      blueprintVersion: course.blueprint?.versions[0] ?? null,
      courseVersion: fullVersion,
      compliance,
      qa,
    },
  });
});

// ── Orientation & Intro Builder ──────────────────────────────────────

router.put(
  "/courses/:courseId/intro",
  validate({
    body: z.object({
      welcomeMessage: z.string().trim().min(10).max(5000),
      mentorBio: z.string().trim().max(2000).nullable().optional(),
      introVideoUrl: z.string().url().nullable().optional(),
      introVideoPath: z.string().max(400).nullable().optional(),
      expectations: z.array(z.string().trim().min(1).max(300)).max(20).default([]),
      requiredTools: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
      howToUse: z.string().trim().max(3000).nullable().optional(),
    }),
  }),
  async (req, res) => {
    const access = await getCourseAccess(req.params.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Accepted mentor or admin access required");

    const draftVersion = await ensureDraftCourseVersion(req.params.courseId, req.user!.id);
    const input = body<Record<string, unknown>>(req);

    const updated = await prisma.courseVersion.update({
      where: { id: draftVersion.id },
      data: { introJson: input as never },
    });

    await prisma.course.update({
      where: { id: req.params.courseId },
      data: {
        ...(Array.isArray(input.requiredTools) ? { recommendedTools: input.requiredTools as string[] } : {}),
        ...(typeof input.welcomeMessage === "string" ? { roadmapSummary: input.welcomeMessage.slice(0, 500) } : {}),
        lifecycleStatus: "CONTENT_IN_PROGRESS",
      },
    });

    res.json({ success: true, data: { introJson: updated.introJson } });
  },
);

// ── Lesson Structural Link / Creation Against Blueprint Requirement ──

router.post(
  "/courses/:courseId/lessons/from-requirement",
  validate({
    body: z.object({
      requirementId: z.string().min(1),
      title: z.string().trim().min(2).max(180).optional(),
    }),
  }),
  async (req, res) => {
    const access = await getCourseAccess(req.params.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Accepted mentor or admin access required");
    const { requirementId, title } = body<{ requirementId: string; title?: string }>(req);

    const draftVersion = await ensureDraftCourseVersion(req.params.courseId, req.user!.id);
    const reqRow = await prisma.blueprintRequirement.findUnique({
      where: { id: requirementId },
      include: { module: { include: { week: true } } },
    });
    if (!reqRow) throw ApiError.notFound("Blueprint requirement not found");

    const existingLesson = await prisma.lesson.findFirst({
      where: { courseId: req.params.courseId, blueprintRequirementId: reqRow.id },
    });
    if (existingLesson) {
      return res.json({ success: true, data: { lesson: existingLesson } });
    }

    let ch = await prisma.chapter.findFirst({
      where: { courseId: req.params.courseId, order: reqRow.module.week.weekNumber },
    });
    if (!ch) {
      ch = await prisma.chapter.create({
        data: {
          courseId: req.params.courseId,
          title: reqRow.module.week.title,
          summary: reqRow.module.week.summary,
          order: reqRow.module.week.weekNumber,
        },
      });
    }
    let topic = await prisma.topic.findFirst({
      where: { chapterId: ch.id, order: reqRow.module.order },
    });
    if (!topic) {
      topic = await prisma.topic.create({
        data: {
          courseId: req.params.courseId,
          chapterId: ch.id,
          title: reqRow.module.title,
          summary: reqRow.module.description,
          order: reqRow.module.order,
        },
      });
    }

    const maxOrder = await prisma.lesson.aggregate({ where: { topicId: topic.id }, _max: { order: true } });
    const lesson = await prisma.lesson.create({
      data: {
        courseId: req.params.courseId,
        topicId: topic.id,
        courseVersionId: draftVersion.id,
        blueprintRequirementId: reqRow.id,
        title: title || reqRow.title,
        type: unitToLessonType(reqRow.requiredContentTypes),
        unitType: reqRow.requiredContentTypes[0] ?? "READING",
        learningObjective: reqRow.learningObjective,
        estimatedMinutes: reqRow.expectedMinutes,
        isMandatory: reqRow.isMandatory,
        isPublished: false,
        order: (maxOrder._max.order ?? 0) + 1,
        createdById: req.user!.id,
      },
    });

    res.status(201).json({ success: true, data: { lesson } });
  },
);

// ── Rich-Text Reading Studio (Tiptap JSON + Autosave + Revisions) ────

router.put(
  "/lessons/:lessonId/reading",
  validate({
    body: z.object({
      richJson: z.record(z.string(), z.unknown()),
      mode: z.enum(["draft", "publish"]).default("publish"),
      changeNote: z.string().trim().max(300).optional(),
    }),
  }),
  async (req, res) => {
    const lesson = await prisma.lesson.findUnique({ where: { id: req.params.lessonId } });
    if (!lesson) throw ApiError.notFound("Lesson not found");
    const access = await getCourseAccess(lesson.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

    const { richJson, mode, changeNote } = body<{ richJson: Record<string, unknown>; mode: "draft" | "publish"; changeNote?: string }>(req);
    const processed = processRichTextDoc(richJson);

    const existing = await prisma.readingContent.findUnique({ where: { lessonId: lesson.id } });

    if (mode === "draft") {
      const saved = existing
        ? await prisma.readingContent.update({
            where: { id: existing.id },
            data: {
              draftJson: processed.richJson as never,
              lastAutosavedAt: new Date(),
              updatedById: req.user!.id,
            },
          })
        : await prisma.readingContent.create({
            data: {
              lessonId: lesson.id,
              richJson: processed.richJson as never,
              sanitizedHtml: processed.sanitizedHtml,
              tocJson: processed.toc as never,
              wordCount: processed.wordCount,
              readingMinutes: processed.readingMinutes,
              draftJson: processed.richJson as never,
              lastAutosavedAt: new Date(),
              updatedById: req.user!.id,
            },
          });
      return res.json({ success: true, data: { reading: saved, savedMode: "draft" } });
    }

    const nextVer = (existing?.versionNumber ?? 0) + 1;
    const saved = await prisma.$transaction(async (tx) => {
      const row = existing
        ? await tx.readingContent.update({
            where: { id: existing.id },
            data: {
              richJson: processed.richJson as never,
              sanitizedHtml: processed.sanitizedHtml,
              tocJson: processed.toc as never,
              wordCount: processed.wordCount,
              readingMinutes: processed.readingMinutes,
              draftJson: null as never,
              versionNumber: nextVer,
              updatedById: req.user!.id,
            },
          })
        : await tx.readingContent.create({
            data: {
              lessonId: lesson.id,
              richJson: processed.richJson as never,
              sanitizedHtml: processed.sanitizedHtml,
              tocJson: processed.toc as never,
              wordCount: processed.wordCount,
              readingMinutes: processed.readingMinutes,
              versionNumber: 1,
              updatedById: req.user!.id,
            },
          });

      await tx.readingRevision.create({
        data: {
          readingContentId: row.id,
          versionNumber: row.versionNumber,
          richJson: processed.richJson as never,
          changeNote: changeNote ?? null,
          editedById: req.user!.id,
        },
      });

      await tx.lesson.update({
        where: { id: lesson.id },
        data: {
          textContent: processed.sanitizedHtml.slice(0, 15000),
          isPublished: processed.wordCount > 0,
        },
      });

      return row;
    });

    await prisma.course.update({
      where: { id: lesson.courseId },
      data: { lifecycleStatus: "CONTENT_IN_PROGRESS" },
    });

    res.json({ success: true, data: { reading: saved, savedMode: "publish" } });
  },
);

router.get("/lessons/:lessonId/reading/revisions", async (req, res) => {
  const lesson = await prisma.lesson.findUnique({ where: { id: req.params.lessonId } });
  if (!lesson) throw ApiError.notFound("Lesson not found");
  const access = await getCourseAccess(lesson.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  const reading = await prisma.readingContent.findUnique({
    where: { lessonId: lesson.id },
    include: {
      revisions: {
        orderBy: { versionNumber: "desc" },
        take: 25,
        include: { editedBy: { select: { firstName: true, lastName: true } } },
      },
    },
  });
  res.json({ success: true, data: { revisions: reading?.revisions ?? [] } });
});

// ── Video Content Studio (Signed Storage + Embeds + Transcript) ──────

router.post(
  "/lessons/:lessonId/video/sign",
  validate({ body: z.object({ filename: z.string().min(1).max(200), sizeBytes: z.number().int().positive() }) }),
  async (req, res) => {
    const lesson = await prisma.lesson.findUnique({ where: { id: req.params.lessonId } });
    if (!lesson) throw ApiError.notFound("Lesson not found");
    const access = await getCourseAccess(lesson.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

    const { filename, sizeBytes } = body<{ filename: string; sizeBytes: number }>(req);
    const ext = fileExt(filename);
    if (![".mp4", ".webm"].includes(ext)) throw ApiError.badRequest("Only .mp4 or .webm videos are allowed");
    const maxVideoBytes = config.limits.maxUploadBytes * 20;
    if (sizeBytes > maxVideoBytes) {
      throw ApiError.badRequest(`Video exceeds ${Math.round(maxVideoBytes / 1024 / 1024)}MB limit`);
    }

    const storagePath = `courses/${lesson.courseId}/lessons/${lesson.id}/${randomUUID()}${ext}`;
    const { data, error } = await supabaseAdmin()
      .storage.from(config.supabase.privateBucket)
      .createSignedUploadUrl(storagePath);
    if (error || !data) throw ApiError.badRequest(`Could not prepare upload: ${error?.message ?? "storage error"}`);

    res.json({ success: true, data: { uploadUrl: data.signedUrl, storagePath, token: data.token } });
  },
);

router.put(
  "/lessons/:lessonId/video",
  validate({
    body: z.object({
      sourceType: z.enum(["UPLOAD", "EXTERNAL_EMBED"]),
      videoPath: z.string().max(400).nullable().optional(),
      externalUrl: z.string().url().nullable().optional(),
      durationSeconds: z.number().int().min(1).max(36000).nullable().optional(),
      transcriptText: z.string().max(100000).nullable().optional(),
      learningObjectives: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
    }),
  }),
  async (req, res) => {
    const lesson = await prisma.lesson.findUnique({ where: { id: req.params.lessonId } });
    if (!lesson) throw ApiError.notFound("Lesson not found");
    const access = await getCourseAccess(lesson.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

    const input = body<{
      sourceType: "UPLOAD" | "EXTERNAL_EMBED";
      videoPath?: string | null;
      externalUrl?: string | null;
      durationSeconds?: number | null;
      transcriptText?: string | null;
      learningObjectives?: string[];
    }>(req);

    if (input.sourceType === "UPLOAD" && !input.videoPath) {
      throw ApiError.badRequest("Upload a video file first");
    }
    if (input.sourceType === "EXTERNAL_EMBED" && !input.externalUrl) {
      throw ApiError.badRequest("Provide a valid video embed URL");
    }

    const expectedPrefix = `courses/${lesson.courseId}/lessons/${lesson.id}/`;
    if (input.videoPath && !input.videoPath.startsWith(expectedPrefix)) {
      throw ApiError.badRequest("Invalid video storage path");
    }

    const previousPath = lesson.videoPath;

    const video = await prisma.$transaction(async (tx) => {
      const vc = await tx.videoContent.upsert({
        where: { lessonId: lesson.id },
        update: {
          sourceType: input.sourceType,
          videoPath: input.sourceType === "UPLOAD" ? input.videoPath! : null,
          externalUrl: input.sourceType === "EXTERNAL_EMBED" ? input.externalUrl! : null,
          durationSeconds: input.durationSeconds ?? null,
          transcriptText: input.transcriptText ?? null,
          learningObjectives: input.learningObjectives ?? [],
        },
        create: {
          lessonId: lesson.id,
          sourceType: input.sourceType,
          videoPath: input.sourceType === "UPLOAD" ? input.videoPath! : null,
          externalUrl: input.sourceType === "EXTERNAL_EMBED" ? input.externalUrl! : null,
          durationSeconds: input.durationSeconds ?? null,
          transcriptText: input.transcriptText ?? null,
          learningObjectives: input.learningObjectives ?? [],
        },
      });

      await tx.lesson.update({
        where: { id: lesson.id },
        data: {
          videoPath: vc.videoPath,
          contentUrl: vc.externalUrl,
          isPublished: true,
        },
      });

      return vc;
    });

    if (previousPath && previousPath !== video.videoPath) {
      await removePrivate(previousPath).catch(() => undefined);
    }

    await prisma.course.update({
      where: { id: lesson.courseId },
      data: { lifecycleStatus: "CONTENT_IN_PROGRESS" },
    });

    const playbackUrl = video.videoPath ? await signedUrl(video.videoPath) : video.externalUrl;
    res.json({ success: true, data: { video, playbackUrl } });
  },
);

// ── Assignment & Weighted Rubric Builder ─────────────────────────────

const rubricPayloadSchema = z.object({
  title: z.string().trim().min(2).max(160),
  passingScorePct: z.number().min(0).max(100).default(60),
  maxScore: z.number().min(1).max(1000).default(100),
  criteria: z.array(z.object({
    name: z.string().trim().min(2).max(140),
    description: z.string().trim().max(500).nullable().optional(),
    weightPct: z.number().min(1).max(100),
    maxScore: z.number().min(1).max(100).default(10),
    performanceLevels: z.array(z.object({
      label: z.string().trim().min(1).max(60),
      minScore: z.number().min(0),
      maxScore: z.number().min(0),
      description: z.string().trim().max(300).default(""),
    })).optional(),
  })).min(1),
});

const assignmentBodySchema = z.object({
  lessonId: z.string().nullable().optional(),
  blueprintRequirementId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().min(5).max(3000),
  problemStatement: z.string().trim().min(5).max(5000),
  instructions: z.string().trim().min(5).max(8000),
  learningObjectives: z.array(z.string().trim().min(1).max(300)).default([]),
  deadlineAt: z.coerce.date().nullable().optional(),
  maxMarks: z.number().min(1).max(1000).default(100),
  allowedFormats: z.array(z.enum(["TEXT", "FILE", "URL", "GITHUB_REPO", "MULTI_FILE"])).min(1).default(["TEXT", "FILE"]),
  allowResubmission: z.boolean().default(true),
  maxAttempts: z.number().int().min(1).max(20).default(3),
  latePolicy: z.enum(["ALLOW", "ALLOW_WITH_PENALTY", "BLOCK"]).default("ALLOW_WITH_PENALTY"),
  latePenaltyPct: z.number().min(0).max(100).default(10),
  isPublished: z.boolean().default(true),
  rubric: rubricPayloadSchema.optional(),
});

router.post(
  "/courses/:courseId/assignments",
  validate({ body: assignmentBodySchema }),
  async (req, res) => {
    const access = await getCourseAccess(req.params.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

    const draftVersion = await ensureDraftCourseVersion(req.params.courseId, req.user!.id);
    const input = body<z.infer<typeof assignmentBodySchema>>(req);

    if (input.rubric) {
      validateRubricCriteria(input.rubric.criteria);
    }

    const created = await prisma.$transaction(async (tx) => {
      let rubricId: string | null = null;
      if (input.rubric) {
        const rubric = await tx.evaluationRubric.create({
          data: {
            courseVersionId: draftVersion.id,
            ownerType: "ASSIGNMENT",
            title: input.rubric.title,
            passingScorePct: input.rubric.passingScorePct,
            maxScore: input.rubric.maxScore,
            criteria: {
              create: input.rubric.criteria.map((c, idx) => ({
                order: idx + 1,
                name: c.name,
                description: c.description ?? null,
                weightPct: c.weightPct,
                maxScore: c.maxScore,
                performanceLevelsJson: (c.performanceLevels ?? []) as never,
              })),
            },
          },
        });
        rubricId = rubric.id;
      }

      return tx.assignment.create({
        data: {
          courseVersionId: draftVersion.id,
          lessonId: input.lessonId ?? null,
          blueprintRequirementId: input.blueprintRequirementId ?? null,
          title: input.title,
          description: input.description,
          problemStatement: input.problemStatement,
          instructions: input.instructions,
          learningObjectives: input.learningObjectives,
          deadlineAt: input.deadlineAt ?? null,
          maxMarks: input.maxMarks,
          allowedFormats: input.allowedFormats,
          allowResubmission: input.allowResubmission,
          maxAttempts: input.maxAttempts,
          latePolicy: input.latePolicy,
          latePenaltyPct: input.latePenaltyPct,
          rubricId,
          isPublished: input.isPublished,
        },
        include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } },
      });
    });

    await prisma.course.update({
      where: { id: req.params.courseId },
      data: { lifecycleStatus: "CONTENT_IN_PROGRESS" },
    });

    res.status(201).json({ success: true, data: { assignment: created } });
  },
);

router.delete("/assignments/:id", async (req, res) => {
  const existing = await prisma.assignment.findUnique({
    where: { id: req.params.id },
    include: { courseVersion: { select: { courseId: true } } },
  });
  if (!existing) throw ApiError.notFound("Assignment not found");
  const access = await getCourseAccess(existing.courseVersion.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  await prisma.assignment.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { deleted: true } });
});

// ── Domain-Adaptable Professional Project Builder ────────────────────

const projectBodySchema = z.object({
  blueprintProjectSpecId: z.string().nullable().optional(),
  title: z.string().trim().min(3).max(180),
  overview: z.string().trim().min(10).max(3000),
  problemStatement: z.string().trim().min(10).max(5000),
  background: z.string().trim().max(3000).nullable().optional(),
  objectives: z.array(z.string().trim().min(1).max(300)).default([]),
  targetUseCase: z.string().trim().max(500).nullable().optional(),
  requiredSkills: z.array(z.string().trim().min(1).max(80)).default([]),
  difficulty: z.enum(["FOUNDATIONAL", "INTERMEDIATE", "ADVANCED", "CAPSTONE"]).default("CAPSTONE"),
  estimatedHours: z.number().min(1).max(300).default(8),
  functionalRequirements: z.array(z.string().trim().min(1).max(300)).default([]),
  technicalRequirements: z.array(z.string().trim().min(1).max(300)).default([]),
  nonFunctionalRequirements: z.array(z.string().trim().min(1).max(300)).default([]),
  tools: z.array(z.string().trim().min(1).max(120)).default([]),
  constraints: z.array(z.string().trim().min(1).max(300)).default([]),
  expectedBehavior: z.string().trim().max(2000).nullable().optional(),
  domainSubmissionSchemaJson: z.object({
    domainType: z.enum(["SOFTWARE", "DESIGN", "AGRICULTURE", "CREATIVE", "RESEARCH", "GENERAL"]).default("GENERAL"),
    fields: z.array(z.object({
      key: z.string().trim().min(1).max(60),
      label: z.string().trim().min(2).max(120),
      kind: z.enum(["TEXT", "FILE", "URL", "GITHUB_REPO", "SCREENSHOTS", "DEMO_VIDEO", "PRESENTATION"]),
      required: z.boolean().default(true),
    })).default([]),
  }).optional(),
  milestones: z.array(z.object({
    title: z.string().trim().min(2).max(160),
    instructions: z.string().trim().min(5).max(3000),
    deliverables: z.array(z.string().trim().min(1).max(200)).min(1),
    submissionFormats: z.array(z.string().trim().min(1)).default(["FILE", "URL"]),
    deadlineAt: z.coerce.date().nullable().optional(),
    isRequired: z.boolean().default(true),
  })).min(1),
  rubric: rubricPayloadSchema,
  isPublished: z.boolean().default(true),
});

router.post(
  "/courses/:courseId/projects",
  validate({ body: projectBodySchema }),
  async (req, res) => {
    const access = await getCourseAccess(req.params.courseId, req.user!);
    if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

    const draftVersion = await ensureDraftCourseVersion(req.params.courseId, req.user!.id);
    const input = body<z.infer<typeof projectBodySchema>>(req);

    validateRubricCriteria(input.rubric.criteria);

    const project = await prisma.$transaction(async (tx) => {
      const rubric = await tx.evaluationRubric.create({
        data: {
          courseVersionId: draftVersion.id,
          ownerType: "PROJECT",
          title: input.rubric.title,
          passingScorePct: input.rubric.passingScorePct,
          maxScore: input.rubric.maxScore,
          criteria: {
            create: input.rubric.criteria.map((c, idx) => ({
              order: idx + 1,
              name: c.name,
              description: c.description ?? null,
              weightPct: c.weightPct,
              maxScore: c.maxScore,
              performanceLevelsJson: (c.performanceLevels ?? []) as never,
            })),
          },
        },
      });

      return tx.project.create({
        data: {
          courseVersionId: draftVersion.id,
          blueprintProjectSpecId: input.blueprintProjectSpecId ?? null,
          title: input.title,
          overview: input.overview,
          problemStatement: input.problemStatement,
          background: input.background ?? null,
          objectives: input.objectives,
          targetUseCase: input.targetUseCase ?? null,
          requiredSkills: input.requiredSkills,
          difficulty: input.difficulty,
          estimatedHours: input.estimatedHours,
          functionalRequirements: input.functionalRequirements,
          technicalRequirements: input.technicalRequirements,
          nonFunctionalRequirements: input.nonFunctionalRequirements,
          tools: input.tools,
          constraints: input.constraints,
          expectedBehavior: input.expectedBehavior ?? null,
          domainSubmissionSchemaJson: (input.domainSubmissionSchemaJson ?? null) as never,
          rubricId: rubric.id,
          isPublished: input.isPublished,
          milestones: {
            create: input.milestones.map((m, idx) => ({
              order: idx + 1,
              title: m.title,
              instructions: m.instructions,
              deliverables: m.deliverables,
              submissionFormats: m.submissionFormats,
              deadlineAt: m.deadlineAt ?? null,
              isRequired: m.isRequired,
            })),
          },
        },
        include: {
          milestones: { orderBy: { order: "asc" } },
          rubric: { include: { criteria: { orderBy: { order: "asc" } } } },
        },
      });
    });

    await prisma.course.update({
      where: { id: req.params.courseId },
      data: { lifecycleStatus: "CONTENT_IN_PROGRESS" },
    });

    res.status(201).json({ success: true, data: { project } });
  },
);

router.delete("/projects/:id", async (req, res) => {
  const existing = await prisma.project.findUnique({
    where: { id: req.params.id },
    include: { courseVersion: { select: { courseId: true } } },
  });
  if (!existing) throw ApiError.notFound("Project not found");
  const access = await getCourseAccess(existing.courseVersion.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  await prisma.project.delete({ where: { id: existing.id } });
  res.json({ success: true, data: { deleted: true } });
});

// ── Submit for Admin Review & Feedback Resolution ────────────────────

router.post("/review-comments/:id/resolve", validate({ body: z.object({ note: z.string().trim().max(1000).optional() }) }), async (req, res) => {
  const comment = await prisma.reviewComment.findUnique({
    where: { id: req.params.id },
    include: { courseReview: { include: { courseVersion: { select: { courseId: true } } } } },
  });
  if (!comment) throw ApiError.notFound("Review comment not found");
  const access = await getCourseAccess(comment.courseReview.courseVersion.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  const { note } = body<{ note?: string }>(req);
  const updated = await prisma.reviewComment.update({
    where: { id: comment.id },
    data: { isResolved: true, resolvedById: req.user!.id, resolvedAt: new Date(), resolutionNote: note ?? null },
  });
  res.json({ success: true, data: { comment: updated } });
});

router.post("/courses/:courseId/submit-for-review", async (req, res) => {
  const access = await getCourseAccess(req.params.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  const draftVersion = await ensureDraftCourseVersion(req.params.courseId, req.user!.id);
  const qa = await runCourseQualityAssurance(draftVersion.id);

  if (!qa.compliance.canSubmitForReview || !qa.canPublish) {
    throw ApiError.badRequest(
      `Course cannot be submitted yet: ${qa.blockers.slice(0, 3).map((b) => b.message).join(" · ") || "Incomplete mandatory blueprint items"}`,
      "COMPLIANCE_INCOMPLETE",
    );
  }

  const course = await prisma.course.findUnique({
    where: { id: req.params.courseId },
    select: { id: true, title: true, slug: true, lifecycleStatus: true },
  });

  const review = await prisma.$transaction(async (tx) => {
    const rev = await tx.courseReview.create({
      data: {
        courseVersionId: draftVersion.id,
        submittedById: req.user!.id,
        status: "PENDING",
        complianceReportJson: qa.compliance as never,
        qaReportJson: qa as never,
      },
    });
    await tx.courseVersion.update({
      where: { id: draftVersion.id },
      data: { status: "SUBMITTED_FOR_REVIEW" },
    });
    await tx.course.update({
      where: { id: req.params.courseId },
      data: { lifecycleStatus: "SUBMITTED_FOR_REVIEW" },
    });
    await tx.approvalHistory.create({
      data: {
        courseId: req.params.courseId,
        courseVersionId: draftVersion.id,
        fromState: course?.lifecycleStatus ?? "CONTENT_IN_PROGRESS",
        toState: "SUBMITTED_FOR_REVIEW",
        actorId: req.user!.id,
        reason: `Mentor submitted v${draftVersion.versionNumber} for approval`,
      },
    });
    return rev;
  });

  const admins = await prisma.user.findMany({ where: { role: "ADMIN", isActive: true }, select: { id: true, email: true } });
  if (admins.length > 0 && course) {
    await dispatchNotificationEvent({
      eventType: "admin.alert",
      recipients: admins.map((a) => ({ userId: a.id, email: a.email })),
      senderId: req.user!.id,
      courseId: course.id,
      title: `Course ready for review: ${course.title}`,
      body: `${req.user!.email} submitted v${draftVersion.versionNumber} for QA and approval.`,
      actionUrl: `/dashboard/admin/courses/${course.id}`,
      idempotencyScope: `course-submit:${review.id}`,
    });
  }

  audit(req.user!.id, "course.submitted_for_review", "course", req.params.courseId, { reviewId: review.id });
  res.status(201).json({ success: true, data: { review, qa } });
});

// ── Mentor Grading Queue & Evaluation Engine ─────────────────────────

router.get("/courses/:courseId/submissions", async (req, res) => {
  const access = await getCourseAccess(req.params.courseId, req.user!);
  if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

  const course = await prisma.course.findUnique({
    where: { id: req.params.courseId },
    select: { activePublishedVersionId: true, versions: { orderBy: { versionNumber: "desc" }, take: 1, select: { id: true } } },
  });
  const versionIds = [...new Set([course?.activePublishedVersionId, course?.versions[0]?.id].filter((v): v is string => Boolean(v)))];
  if (versionIds.length === 0) {
    return res.json({ success: true, data: { assignmentSubmissions: [], projectSubmissions: [] } });
  }

  const [assignmentSubmissions, projectSubmissions] = await Promise.all([
    prisma.assignmentSubmission.findMany({
      where: { assignment: { courseVersionId: { in: versionIds } } },
      orderBy: { updatedAt: "desc" },
      include: {
        assignment: { include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } } },
        learnerParticipant: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } } } },
        evaluationResults: true,
      },
    }),
    prisma.projectSubmission.findMany({
      where: { project: { courseVersionId: { in: versionIds } } },
      orderBy: { updatedAt: "desc" },
      include: {
        project: { include: { rubric: { include: { criteria: { orderBy: { order: "asc" } } } } } },
        milestone: true,
        learnerParticipant: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } } } },
        evaluationResults: true,
      },
    }),
  ]);

  res.json({ success: true, data: { assignmentSubmissions, projectSubmissions } });
});

router.post(
  "/submissions/:kind/:id/evaluate",
  validate({
    body: z.object({
      decision: z.enum(["GRADED", "ACCEPTED", "REVISION_REQUESTED"]),
      feedback: z.string().trim().min(3).max(4000),
      manualScore: z.number().min(0).max(1000).optional(),
      criterionScores: z.array(z.object({
        criterionId: z.string().min(1),
        scoreAwarded: z.number().min(0),
        selectedLevel: z.string().max(60).nullable().optional(),
        comment: z.string().max(1000).nullable().optional(),
      })).optional(),
    }),
  }),
  async (req, res) => {
    const { kind, id } = req.params;
    const { decision, feedback, manualScore, criterionScores } = body<{
      decision: "GRADED" | "ACCEPTED" | "REVISION_REQUESTED";
      feedback: string;
      manualScore?: number;
      criterionScores?: Array<{ criterionId: string; scoreAwarded: number; selectedLevel?: string | null; comment?: string | null }>;
    }>(req);

    if (kind === "assignment") {
      const sub = await prisma.assignmentSubmission.findUnique({
        where: { id },
        include: {
          assignment: {
            include: {
              courseVersion: { select: { courseId: true } },
              rubric: { include: { criteria: true } },
            },
          },
          learnerParticipant: { include: { user: { select: { id: true, email: true, firstName: true } } } },
        },
      });
      if (!sub) throw ApiError.notFound("Submission not found");
      const access = await getCourseAccess(sub.assignment.courseVersion.courseId, req.user!);
      if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

      let computedScore = manualScore ?? sub.score ?? 0;
      if (sub.assignment.rubric && criterionScores && criterionScores.length > 0) {
        const calc = calculateWeightedEvaluation({
          criteria: sub.assignment.rubric.criteria,
          scores: criterionScores,
          rubricMaxScore: sub.assignment.maxMarks,
        });
        computedScore = calc.scaledScore;
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (criterionScores && criterionScores.length > 0) {
          await tx.evaluationResult.deleteMany({ where: { assignmentSubmissionId: sub.id } });
          await tx.evaluationResult.createMany({
            data: criterionScores.map((cs) => ({
              criterionId: cs.criterionId,
              assignmentSubmissionId: sub.id,
              scoreAwarded: cs.scoreAwarded,
              selectedLevel: cs.selectedLevel ?? null,
              comment: cs.comment ?? null,
              evaluatedById: req.user!.id,
            })),
          });
        }
        return tx.assignmentSubmission.update({
          where: { id: sub.id },
          data: {
            status: decision,
            score: computedScore,
            feedback,
            gradedById: req.user!.id,
            gradedAt: new Date(),
          },
        });
      });

      const completion = await evaluateParticipantCompletion(sub.learnerParticipantId, { issueCertificateIfEligible: true });
      await dispatchNotificationEvent({
        eventType: "submission.evaluated",
        recipients: [{ userId: sub.learnerParticipant.user.id, email: sub.learnerParticipant.user.email, firstName: sub.learnerParticipant.user.firstName }],
        senderId: req.user!.id,
        courseId: sub.assignment.courseVersion.courseId,
        title: `Assignment ${decision.toLowerCase().replace("_", " ")}: ${sub.assignment.title}`,
        body: `Mentor feedback posted (Score: ${computedScore}/${sub.assignment.maxMarks}).`,
        actionUrl: `/learn/${sub.assignment.courseVersion.courseId}`,
        idempotencyScope: `eval-assign:${sub.id}:${Date.now()}`,
      });

      return res.json({ success: true, data: { submission: updated, completion } });
    }

    if (kind === "project") {
      const sub = await prisma.projectSubmission.findUnique({
        where: { id },
        include: {
          project: {
            include: {
              courseVersion: { select: { courseId: true } },
              rubric: { include: { criteria: true } },
            },
          },
          learnerParticipant: { include: { user: { select: { id: true, email: true, firstName: true } } } },
        },
      });
      if (!sub) throw ApiError.notFound("Project submission not found");
      const access = await getCourseAccess(sub.project.courseVersion.courseId, req.user!);
      if (!access.isStaff) throw ApiError.forbidden("Mentor or admin access required");

      let weightedScore = manualScore ?? sub.weightedScore ?? 0;
      if (sub.project.rubric && criterionScores && criterionScores.length > 0) {
        const calc = calculateWeightedEvaluation({
          criteria: sub.project.rubric.criteria,
          scores: criterionScores,
          rubricMaxScore: 100,
        });
        weightedScore = calc.weightedPct;
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (criterionScores && criterionScores.length > 0) {
          await tx.evaluationResult.deleteMany({ where: { projectSubmissionId: sub.id } });
          await tx.evaluationResult.createMany({
            data: criterionScores.map((cs) => ({
              criterionId: cs.criterionId,
              projectSubmissionId: sub.id,
              scoreAwarded: cs.scoreAwarded,
              selectedLevel: cs.selectedLevel ?? null,
              comment: cs.comment ?? null,
              evaluatedById: req.user!.id,
            })),
          });
        }
        return tx.projectSubmission.update({
          where: { id: sub.id },
          data: {
            status: decision,
            weightedScore,
            mentorFeedback: feedback,
            reviewedById: req.user!.id,
            reviewedAt: new Date(),
          },
        });
      });

      const completion = await evaluateParticipantCompletion(sub.learnerParticipantId, { issueCertificateIfEligible: true });
      await dispatchNotificationEvent({
        eventType: "submission.evaluated",
        recipients: [{ userId: sub.learnerParticipant.user.id, email: sub.learnerParticipant.user.email, firstName: sub.learnerParticipant.user.firstName }],
        senderId: req.user!.id,
        courseId: sub.project.courseVersion.courseId,
        title: `Project update: ${sub.project.title}`,
        body: `Your project submission was marked ${decision.toLowerCase().replace("_", " ")} (${weightedScore}%).`,
        idempotencyScope: `eval-proj:${sub.id}:${Date.now()}`,
      });

      return res.json({ success: true, data: { submission: updated, completion } });
    }

    throw ApiError.badRequest("Unknown submission kind");
  },
);

export default router;
