import { Router } from "express";
import { z } from "zod";
import { prisma } from "../../lib/prisma.js";
import { requireAuth, requireRole } from "../../middlewares/auth.js";
import { validate, body } from "../../middlewares/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { audit } from "../../lib/audit.js";
import { dispatchNotificationEvent } from "../../services/notifications.service.js";
import { ensureSystemTemplates, DEFAULT_COMPLETION_RULES, type TemplateWeekSpec } from "../../services/templates.service.js";
import { compareBlueprintVersions } from "../../services/versioning.service.js";
import { UnitContentType } from "@prisma/client";

const router = Router();
router.use(requireAuth, requireRole("ADMIN"));

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

const unitTypesEnum = z.nativeEnum(UnitContentType);

const projectSpecSchema = z.object({
  problemDomain: z.string().trim().min(2).max(120),
  objective: z.string().trim().min(5).max(2000),
  expectedSkills: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  complexity: z.enum(["FOUNDATIONAL", "INTERMEDIATE", "ADVANCED", "CAPSTONE"]).default("INTERMEDIATE"),
  estimatedHours: z.number().min(0.5).max(200).default(6),
  milestonesOutlineJson: z.array(z.object({
    title: z.string().trim().min(2).max(140),
    deliverables: z.array(z.string().trim().min(1).max(200)).default([]),
  })).optional(),
  deliverables: z.array(z.string().trim().min(1).max(200)).default([]),
  submissionRequirements: z.array(z.string().trim().min(1).max(200)).default([]),
  evaluationDimensionsJson: z.array(z.object({
    name: z.string().trim().min(2).max(120),
    weightPct: z.number().min(1).max(100),
    description: z.string().trim().max(400).default(""),
  })).optional(),
  minAcceptanceConditions: z.string().trim().max(1000).nullable().optional(),
});

const requirementSchema = z.object({
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000).nullable().optional(),
  learningObjective: z.string().trim().max(600).nullable().optional(),
  requiredContentTypes: z.array(unitTypesEnum).min(1).default(["READING"]),
  expectedMinutes: z.number().int().min(5).max(1200).default(30),
  isMandatory: z.boolean().default(true),
  prerequisiteRequirementId: z.string().nullable().optional(),
  completionCriteriaJson: z.record(z.string(), z.unknown()).nullable().optional(),
  assessmentRequirementJson: z.record(z.string(), z.unknown()).nullable().optional(),
  projectSpec: projectSpecSchema.nullable().optional(),
});

const weekSchema = z.object({
  weekNumber: z.number().int().min(1).max(52),
  title: z.string().trim().min(2).max(180),
  summary: z.string().trim().max(1000).nullable().optional(),
  expectedHours: z.number().min(0.5).max(80).nullable().optional(),
  modules: z.array(z.object({
    title: z.string().trim().min(2).max(180),
    description: z.string().trim().max(1000).nullable().optional(),
    requirements: z.array(requirementSchema).default([]),
  })).default([]),
});

const blueprintUpsertSchema = z.object({
  metadata: z.object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().min(10).max(5000).optional(),
    category: z.string().trim().min(1).max(80).optional(),
    subcategory: z.string().trim().max(80).nullable().optional(),
    level: z.string().trim().max(40).nullable().optional(),
    language: z.string().trim().max(40).optional(),
    durationHours: z.number().int().min(1).max(500).nullable().optional(),
    expectedWeeklyHours: z.number().int().min(1).max(80).nullable().optional(),
    learningOutcomes: z.array(z.string().trim().min(2).max(300)).optional(),
    skillsGained: z.array(z.string().trim().min(1).max(80)).optional(),
    prerequisites: z.array(z.string().trim().min(1).max(300)).optional(),
    targetAudience: z.array(z.string().trim().min(1).max(200)).optional(),
    recommendedTools: z.array(z.string().trim().min(1).max(120)).optional(),
    careerRelevance: z.string().trim().max(2000).nullable().optional(),
  }).optional(),
  completionRules: z.object({
    requireAllMandatoryLessons: z.boolean().default(true),
    minVideoWatchPct: z.number().min(0).max(100).default(80),
    requireRequiredAssignmentsSubmitted: z.boolean().default(true),
    minAssignmentAveragePct: z.number().min(0).max(100).default(60),
    requireAllRequiredMilestonesAccepted: z.boolean().default(true),
    requireFinalProjectAccepted: z.boolean().default(true),
    minLiveAttendancePct: z.number().min(0).max(100).default(0),
  }).optional(),
  weeks: z.array(weekSchema).min(1).max(52),
});

async function loadBlueprintFull(courseId: string) {
  return prisma.courseBlueprint.findUnique({
    where: { courseId },
    include: {
      template: { select: { id: true, slug: true, name: true, durationWeeks: true } },
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          publishedBy: { select: { firstName: true, lastName: true } },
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
  });
}

async function cloneOrCreateDraftBlueprintVersion(courseId: string, adminUserId: string) {
  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course) throw ApiError.notFound("Course not found");

  let bp = await prisma.courseBlueprint.findUnique({
    where: { courseId },
    include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
  });

  if (!bp) {
    bp = await prisma.courseBlueprint.create({
      data: {
        courseId,
        currentVersionNumber: 1,
        createdById: adminUserId,
        versions: {
          create: {
            versionNumber: 1,
            status: "DRAFT",
            isImmutable: false,
            metadataSnapshotJson: {
              title: course.title,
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
            },
            completionRulesJson: DEFAULT_COMPLETION_RULES as never,
          },
        },
      },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } },
    });
  }

  const latest = bp.versions[0];
  if (latest && !latest.isImmutable && latest.status === "DRAFT") {
    return { blueprint: bp, draftVersion: latest };
  }

  const nextNum = (latest?.versionNumber ?? bp.currentVersionNumber) + 1;
  const created = await prisma.blueprintVersion.create({
    data: {
      blueprintId: bp.id,
      versionNumber: nextNum,
      status: "DRAFT",
      isImmutable: false,
      metadataSnapshotJson: (latest?.metadataSnapshotJson ?? {
        title: course.title,
        learningOutcomes: course.learningOutcomes,
      }) as never,
      completionRulesJson: (latest?.completionRulesJson ?? DEFAULT_COMPLETION_RULES) as never,
    },
  });
  await prisma.courseBlueprint.update({
    where: { id: bp.id },
    data: { currentVersionNumber: nextNum },
  });

  return { blueprint: bp, draftVersion: created };
}

function summarizeBlueprintMetrics(weeks: z.infer<typeof weekSchema>[], learningOutcomesCount: number) {
  let totalModules = 0;
  let totalLessons = 0;
  let totalMinutes = 0;
  let readingCount = 0;
  let videoCount = 0;
  let assignmentCount = 0;
  let projectCount = 0;
  let liveSessionCount = 0;
  const warnings: string[] = [];

  for (const w of weeks) {
    totalModules += w.modules.length;
    let wm = 0;
    for (const m of w.modules) {
      for (const r of m.requirements) {
        totalLessons += 1;
        totalMinutes += r.expectedMinutes;
        wm += r.expectedMinutes;
        if (r.requiredContentTypes.includes("READING")) readingCount += 1;
        if (r.requiredContentTypes.includes("VIDEO")) videoCount += 1;
        if (r.requiredContentTypes.includes("ASSIGNMENT") || r.requiredContentTypes.includes("PRACTICAL_EXERCISE")) assignmentCount += 1;
        if (r.requiredContentTypes.includes("PROJECT")) projectCount += 1;
        if (r.requiredContentTypes.includes("LIVE_SESSION") || r.requiredContentTypes.includes("DOUBT_SESSION")) liveSessionCount += 1;
      }
    }
    if (wm === 0) warnings.push(`Week ${w.weekNumber} ("${w.title}") has no scheduled requirements.`);
    if (wm > 900) warnings.push(`Week ${w.weekNumber} ("${w.title}") is overloaded (${Math.round(wm / 60)}h > 15h).`);
  }
  if (learningOutcomesCount === 0) warnings.push("No learning outcomes defined yet.");

  return {
    totalWeeks: weeks.length,
    totalModules,
    totalLessons,
    learningHours: Number((totalMinutes / 60).toFixed(1)),
    readingCount,
    videoCount,
    assignmentCount,
    projectCount,
    liveSessionCount,
    warnings,
  };
}

// ── Templates ────────────────────────────────────────────────────────

router.get("/course-templates", async (_req, res) => {
  await ensureSystemTemplates();
  const templates = await prisma.courseTemplate.findMany({
    orderBy: [{ isSystem: "desc" }, { durationWeeks: "asc" }, { createdAt: "desc" }],
    include: { createdBy: { select: { firstName: true, lastName: true } } },
  });
  res.json({ success: true, data: { templates } });
});

router.post(
  "/course-templates",
  validate({
    body: z.object({
      name: z.string().trim().min(3).max(120),
      description: z.string().trim().min(5).max(1000),
      durationWeeks: z.number().int().min(1).max(52),
      weeks: z.array(weekSchema).min(1),
      defaultCompletionRules: z.record(z.string(), z.unknown()).optional(),
    }),
  }),
  async (req, res) => {
    const input = body<{
      name: string;
      description: string;
      durationWeeks: number;
      weeks: z.infer<typeof weekSchema>[];
      defaultCompletionRules?: Record<string, unknown>;
    }>(req);

    const baseSlug = slugify(input.name) || `template-${Date.now()}`;
    const existing = await prisma.courseTemplate.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const template = await prisma.courseTemplate.create({
      data: {
        slug,
        name: input.name,
        description: input.description,
        durationWeeks: input.durationWeeks,
        isSystem: false,
        structureJson: {
          weeks: input.weeks.map((w) => ({
            weekNumber: w.weekNumber,
            title: w.title,
            summary: w.summary ?? "",
            expectedHours: w.expectedHours ?? 6,
            modules: w.modules.map((m) => ({
              title: m.title,
              description: m.description ?? "",
              units: m.requirements.map((r) => ({
                title: r.title,
                description: r.description ?? "",
                learningObjective: r.learningObjective ?? "",
                requiredContentTypes: r.requiredContentTypes,
                expectedMinutes: r.expectedMinutes,
                isMandatory: r.isMandatory,
              })),
            })),
          })),
          defaultCompletionRules: input.defaultCompletionRules ?? DEFAULT_COMPLETION_RULES,
        } as never,
        createdById: req.user!.id,
      },
    });
    audit(req.user!.id, "template.created", "courseTemplate", template.id, { slug: template.slug });
    res.status(201).json({ success: true, data: { template } });
  },
);

router.delete("/course-templates/:id", async (req, res) => {
  const tpl = await prisma.courseTemplate.findUnique({ where: { id: req.params.id } });
  if (!tpl) throw ApiError.notFound("Template not found");
  if (tpl.isSystem) throw ApiError.badRequest("Built-in system templates cannot be deleted", "SYSTEM_TEMPLATE");
  await prisma.courseTemplate.delete({ where: { id: tpl.id } });
  res.json({ success: true, data: { deleted: true } });
});

// ── Blueprint CRUD & Lifecycle ───────────────────────────────────────

router.get("/courses/:courseId/blueprint", async (req, res) => {
  const course = await prisma.course.findUnique({
    where: { id: req.params.courseId },
    include: {
      participants: {
        where: { role: "MENTOR" },
        include: { user: { select: { id: true, firstName: true, lastName: true, email: true, avatarUrl: true } } },
      },
      versions: {
        orderBy: { versionNumber: "desc" },
        take: 10,
        select: { id: true, versionNumber: true, status: true, publishedAt: true, updatedAt: true },
      },
      approvalHistory: {
        orderBy: { createdAt: "desc" },
        take: 15,
        include: { actor: { select: { firstName: true, lastName: true } } },
      },
    },
  });
  if (!course) throw ApiError.notFound("Course not found");

  const blueprint = await loadBlueprintFull(course.id);
  const draft = blueprint?.versions.find((v) => v.status === "DRAFT") ?? blueprint?.versions[0] ?? null;
  const metrics = draft
    ? summarizeBlueprintMetrics(
        draft.weeks.map((w) => ({
          weekNumber: w.weekNumber,
          title: w.title,
          summary: w.summary,
          expectedHours: w.expectedHours,
          modules: w.modules.map((m) => ({
            title: m.title,
            description: m.description,
            requirements: m.requirements.map((r) => ({
              title: r.title,
              description: r.description,
              learningObjective: r.learningObjective,
              requiredContentTypes: r.requiredContentTypes,
              expectedMinutes: r.expectedMinutes,
              isMandatory: r.isMandatory,
              projectSpec: r.projectSpec ? {
                problemDomain: r.projectSpec.problemDomain,
                objective: r.projectSpec.objective,
                expectedSkills: r.projectSpec.expectedSkills,
                complexity: r.projectSpec.complexity as "FOUNDATIONAL" | "INTERMEDIATE" | "ADVANCED" | "CAPSTONE",
                estimatedHours: r.projectSpec.estimatedHours,
                deliverables: r.projectSpec.deliverables,
                submissionRequirements: r.projectSpec.submissionRequirements,
                minAcceptanceConditions: r.projectSpec.minAcceptanceConditions,
              } : null,
            })),
          })),
        })),
        course.learningOutcomes.length,
      )
    : null;

  res.json({ success: true, data: { course, blueprint, metrics } });
});

router.put("/courses/:courseId/blueprint", validate({ body: blueprintUpsertSchema }), async (req, res) => {
  const input = body<z.infer<typeof blueprintUpsertSchema>>(req);
  const { courseId } = req.params;
  const { draftVersion } = await cloneOrCreateDraftBlueprintVersion(courseId, req.user!.id);

  await prisma.$transaction(async (tx) => {
    if (input.metadata) {
      await tx.course.update({
        where: { id: courseId },
        data: {
          ...(input.metadata.title ? { title: input.metadata.title } : {}),
          ...(input.metadata.description ? { description: input.metadata.description } : {}),
          ...(input.metadata.category ? { category: input.metadata.category } : {}),
          ...(input.metadata.subcategory !== undefined ? { subcategory: input.metadata.subcategory } : {}),
          ...(input.metadata.level !== undefined ? { level: input.metadata.level } : {}),
          ...(input.metadata.language ? { language: input.metadata.language } : {}),
          ...(input.metadata.durationHours !== undefined ? { durationHours: input.metadata.durationHours } : {}),
          ...(input.metadata.expectedWeeklyHours !== undefined ? { expectedWeeklyHours: input.metadata.expectedWeeklyHours } : {}),
          ...(input.metadata.learningOutcomes ? { learningOutcomes: input.metadata.learningOutcomes } : {}),
          ...(input.metadata.skillsGained ? { skillsGained: input.metadata.skillsGained } : {}),
          ...(input.metadata.prerequisites ? { prerequisites: input.metadata.prerequisites } : {}),
          ...(input.metadata.targetAudience ? { targetAudience: input.metadata.targetAudience } : {}),
          ...(input.metadata.recommendedTools ? { recommendedTools: input.metadata.recommendedTools } : {}),
          ...(input.metadata.careerRelevance !== undefined ? { careerRelevance: input.metadata.careerRelevance } : {}),
        },
      });
    }

    await tx.blueprintWeek.deleteMany({ where: { blueprintVersionId: draftVersion.id } });

    await tx.blueprintVersion.update({
      where: { id: draftVersion.id },
      data: {
        ...(input.metadata ? { metadataSnapshotJson: input.metadata as never } : {}),
        ...(input.completionRules ? { completionRulesJson: input.completionRules as never } : {}),
      },
    });

    for (let wi = 0; wi < input.weeks.length; wi += 1) {
      const w = input.weeks[wi]!;
      const bw = await tx.blueprintWeek.create({
        data: {
          blueprintVersionId: draftVersion.id,
          weekNumber: wi + 1,
          title: w.title,
          summary: w.summary ?? null,
          expectedHours: w.expectedHours ?? null,
        },
      });
      for (let mi = 0; mi < w.modules.length; mi += 1) {
        const m = w.modules[mi]!;
        const bm = await tx.blueprintModule.create({
          data: {
            weekId: bw.id,
            order: mi + 1,
            title: m.title,
            description: m.description ?? null,
          },
        });
        for (let ri = 0; ri < m.requirements.length; ri += 1) {
          const r = m.requirements[ri]!;
          const reqRow = await tx.blueprintRequirement.create({
            data: {
              moduleId: bm.id,
              order: ri + 1,
              title: r.title,
              description: r.description ?? null,
              learningObjective: r.learningObjective ?? null,
              requiredContentTypes: r.requiredContentTypes,
              expectedMinutes: r.expectedMinutes,
              isMandatory: r.isMandatory,
              prerequisiteRequirementId: r.prerequisiteRequirementId ?? null,
              completionCriteriaJson: (r.completionCriteriaJson ?? null) as never,
              assessmentRequirementJson: (r.assessmentRequirementJson ?? null) as never,
            },
          });
          if (r.projectSpec) {
            await tx.blueprintProjectSpec.create({
              data: {
                requirementId: reqRow.id,
                problemDomain: r.projectSpec.problemDomain,
                objective: r.projectSpec.objective,
                expectedSkills: r.projectSpec.expectedSkills,
                complexity: r.projectSpec.complexity,
                estimatedHours: r.projectSpec.estimatedHours,
                milestonesOutlineJson: (r.projectSpec.milestonesOutlineJson ?? []) as never,
                deliverables: r.projectSpec.deliverables,
                submissionRequirements: r.projectSpec.submissionRequirements,
                evaluationDimensionsJson: (r.projectSpec.evaluationDimensionsJson ?? []) as never,
                minAcceptanceConditions: r.projectSpec.minAcceptanceConditions ?? null,
              },
            });
          }
        }
      }
    }
  });

  audit(req.user!.id, "blueprint.updated", "course", courseId, { versionId: draftVersion.id });
  const blueprint = await loadBlueprintFull(courseId);
  res.json({ success: true, data: { blueprint } });
});

router.post(
  "/courses/:courseId/blueprint/apply-template",
  validate({ body: z.object({ templateId: z.string().min(1) }) }),
  async (req, res) => {
    await ensureSystemTemplates();
    const { templateId } = body<{ templateId: string }>(req);
    const tpl = await prisma.courseTemplate.findUnique({ where: { id: templateId } });
    if (!tpl) throw ApiError.notFound("Template not found");

    const { blueprint: bp, draftVersion } = await cloneOrCreateDraftBlueprintVersion(req.params.courseId, req.user!.id);
    const parsed = tpl.structureJson as { weeks?: TemplateWeekSpec[]; defaultCompletionRules?: Record<string, unknown> };
    const weeks = parsed.weeks ?? [];

    await prisma.$transaction(async (tx) => {
      await tx.courseBlueprint.update({ where: { id: bp.id }, data: { templateId: tpl.id } });
      await tx.blueprintWeek.deleteMany({ where: { blueprintVersionId: draftVersion.id } });
      if (parsed.defaultCompletionRules) {
        await tx.blueprintVersion.update({
          where: { id: draftVersion.id },
          data: { completionRulesJson: parsed.defaultCompletionRules as never },
        });
      }
      for (const w of weeks) {
        const bw = await tx.blueprintWeek.create({
          data: {
            blueprintVersionId: draftVersion.id,
            weekNumber: w.weekNumber,
            title: w.title,
            summary: w.summary ?? null,
            expectedHours: w.expectedHours ?? null,
          },
        });
        for (let mi = 0; mi < w.modules.length; mi += 1) {
          const m = w.modules[mi]!;
          const bm = await tx.blueprintModule.create({
            data: { weekId: bw.id, order: mi + 1, title: m.title, description: m.description ?? null },
          });
          for (let ri = 0; ri < m.units.length; ri += 1) {
            const u = m.units[ri]!;
            const reqRow = await tx.blueprintRequirement.create({
              data: {
                moduleId: bm.id,
                order: ri + 1,
                title: u.title,
                description: u.description,
                learningObjective: u.learningObjective,
                requiredContentTypes: u.requiredContentTypes,
                expectedMinutes: u.expectedMinutes,
                isMandatory: u.isMandatory,
              },
            });
            if (u.projectSpec) {
              await tx.blueprintProjectSpec.create({
                data: {
                  requirementId: reqRow.id,
                  problemDomain: u.projectSpec.problemDomain,
                  objective: u.projectSpec.objective,
                  expectedSkills: u.projectSpec.expectedSkills,
                  complexity: u.projectSpec.complexity,
                  estimatedHours: u.projectSpec.estimatedHours,
                  milestonesOutlineJson: u.projectSpec.milestonesOutline as never,
                  deliverables: u.projectSpec.deliverables,
                  submissionRequirements: u.projectSpec.submissionRequirements,
                  evaluationDimensionsJson: u.projectSpec.evaluationDimensions as never,
                  minAcceptanceConditions: u.projectSpec.minAcceptanceConditions,
                },
              });
            }
          }
        }
      }
    });

    const full = await loadBlueprintFull(req.params.courseId);
    res.json({ success: true, data: { blueprint: full } });
  },
);

router.post("/courses/:courseId/blueprint/publish", async (req, res) => {
  const { courseId } = req.params;
  const bp = await loadBlueprintFull(courseId);
  if (!bp) throw ApiError.notFound("Course blueprint not found");
  const target = bp.versions.find((v) => v.status === "DRAFT") ?? bp.versions[0];
  if (!target) throw ApiError.badRequest("No blueprint draft to publish");
  if (target.weeks.length === 0) throw ApiError.badRequest("Add at least one week before publishing the blueprint");

  const course = await prisma.course.findUnique({ where: { id: courseId }, select: { lifecycleStatus: true } });
  if (!course) throw ApiError.notFound("Course not found");

  await prisma.$transaction(async (tx) => {
    await tx.blueprintVersion.updateMany({
      where: { blueprintId: bp.id, status: "PUBLISHED" },
      data: { status: "SUPERSEDED" },
    });
    await tx.blueprintVersion.update({
      where: { id: target.id },
      data: {
        status: "PUBLISHED",
        isImmutable: true,
        publishedById: req.user!.id,
        publishedAt: new Date(),
      },
    });
    await tx.course.update({
      where: { id: courseId },
      data: {
        activeBlueprintVersionId: target.id,
        ...(course.lifecycleStatus === "BLUEPRINT_DRAFT" ? { lifecycleStatus: "BLUEPRINT_PUBLISHED" } : {}),
      },
    });
    await tx.approvalHistory.create({
      data: {
        courseId,
        fromState: course.lifecycleStatus,
        toState: course.lifecycleStatus === "BLUEPRINT_DRAFT" ? "BLUEPRINT_PUBLISHED" : course.lifecycleStatus,
        actorId: req.user!.id,
        reason: `Published Blueprint v${target.versionNumber}`,
      },
    });
  });

  audit(req.user!.id, "blueprint.published", "course", courseId, { blueprintVersionId: target.id });
  const fresh = await loadBlueprintFull(courseId);
  res.json({ success: true, data: { blueprint: fresh } });
});

router.get(
  "/courses/:courseId/blueprint/compare",
  validate({ query: z.object({ from: z.string().min(1), to: z.string().min(1) }) }),
  async (req, res) => {
    const { from, to } = req.query as { from: string; to: string };
    const diff = await compareBlueprintVersions(from, to);
    res.json({ success: true, data: { diff } });
  },
);

router.post(
  "/courses/:courseId/blueprint/revert",
  validate({ body: z.object({ versionId: z.string().min(1) }) }),
  async (req, res) => {
    const { versionId } = body<{ versionId: string }>(req);
    const source = await prisma.blueprintVersion.findUnique({
      where: { id: versionId },
      include: {
        blueprint: true,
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
    if (!source || source.blueprint.courseId !== req.params.courseId) {
      throw ApiError.notFound("Target blueprint version not found");
    }

    const { draftVersion } = await cloneOrCreateDraftBlueprintVersion(req.params.courseId, req.user!.id);
    await prisma.$transaction(async (tx) => {
      await tx.blueprintWeek.deleteMany({ where: { blueprintVersionId: draftVersion.id } });
      await tx.blueprintVersion.update({
        where: { id: draftVersion.id },
        data: {
          metadataSnapshotJson: source.metadataSnapshotJson as never,
          completionRulesJson: source.completionRulesJson as never,
        },
      });
      for (const w of source.weeks) {
        const bw = await tx.blueprintWeek.create({
          data: {
            blueprintVersionId: draftVersion.id,
            weekNumber: w.weekNumber,
            title: w.title,
            summary: w.summary,
            expectedHours: w.expectedHours,
          },
        });
        for (const m of w.modules) {
          const bm = await tx.blueprintModule.create({
            data: { weekId: bw.id, order: m.order, title: m.title, description: m.description },
          });
          for (const r of m.requirements) {
            const reqRow = await tx.blueprintRequirement.create({
              data: {
                moduleId: bm.id,
                order: r.order,
                title: r.title,
                description: r.description,
                learningObjective: r.learningObjective,
                requiredContentTypes: r.requiredContentTypes,
                expectedMinutes: r.expectedMinutes,
                isMandatory: r.isMandatory,
                completionCriteriaJson: (r.completionCriteriaJson ?? null) as never,
                assessmentRequirementJson: (r.assessmentRequirementJson ?? null) as never,
              },
            });
            if (r.projectSpec) {
              await tx.blueprintProjectSpec.create({
                data: {
                  requirementId: reqRow.id,
                  problemDomain: r.projectSpec.problemDomain,
                  objective: r.projectSpec.objective,
                  expectedSkills: r.projectSpec.expectedSkills,
                  complexity: r.projectSpec.complexity,
                  estimatedHours: r.projectSpec.estimatedHours,
                  milestonesOutlineJson: r.projectSpec.milestonesOutlineJson as never,
                  deliverables: r.projectSpec.deliverables,
                  submissionRequirements: r.projectSpec.submissionRequirements,
                  evaluationDimensionsJson: r.projectSpec.evaluationDimensionsJson as never,
                  minAcceptanceConditions: r.projectSpec.minAcceptanceConditions,
                },
              });
            }
          }
        }
      }
    });

    const full = await loadBlueprintFull(req.params.courseId);
    res.json({ success: true, data: { blueprint: full } });
  },
);

// ── Assign Mentor to Published Blueprint ─────────────────────────────

router.post(
  "/courses/:courseId/assign-mentor",
  validate({
    body: z.object({
      userId: z.string().min(1),
      capacity: z.number().int().min(1).max(1000).nullable().optional(),
      autoAccept: z.boolean().default(false),
    }),
  }),
  async (req, res) => {
    const { userId, capacity, autoAccept } = body<{ userId: string; capacity?: number | null; autoAccept: boolean }>(req);
    const { courseId } = req.params;

    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { id: true, title: true, slug: true, lifecycleStatus: true, activeBlueprintVersionId: true },
    });
    if (!course) throw ApiError.notFound("Course not found");
    if (!course.activeBlueprintVersionId) {
      throw ApiError.badRequest("Publish a course blueprint before assigning a mentor", "BLUEPRINT_NOT_PUBLISHED");
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, firstName: true, lastName: true } });
    if (!user) throw ApiError.notFound("Mentor user not found");

    const participant = await prisma.$transaction(async (tx) => {
      const existing = await tx.courseParticipant.findUnique({
        where: { courseId_userId: { courseId, userId } },
      });
      if (existing && existing.role === "LEARNER") {
        throw ApiError.conflict("User is enrolled as a learner in this course", "ALREADY_LEARNER");
      }

      const offerStatus = autoAccept ? "ACCEPTED" : "PENDING";
      const record = existing
        ? await tx.courseParticipant.update({
            where: { id: existing.id },
            data: {
              role: "MENTOR",
              status: "ACTIVE",
              capacity: capacity ?? existing.capacity,
              mentorOfferStatus: offerStatus,
              mentorRespondedAt: autoAccept ? new Date() : null,
            },
          })
        : await tx.courseParticipant.create({
            data: {
              courseId,
              userId,
              role: "MENTOR",
              status: "ACTIVE",
              capacity: capacity ?? null,
              mentorOfferStatus: offerStatus,
              mentorRespondedAt: autoAccept ? new Date() : null,
            },
          });

      const nextLifecycle = autoAccept ? "MENTOR_ACCEPTED" : "MENTOR_ASSIGNED";
      await tx.course.update({
        where: { id: courseId },
        data: { lifecycleStatus: nextLifecycle },
      });
      await tx.approvalHistory.create({
        data: {
          courseId,
          fromState: course.lifecycleStatus,
          toState: nextLifecycle,
          actorId: req.user!.id,
          reason: `Assigned mentor ${user.firstName} ${user.lastName} (${offerStatus})`,
        },
      });
      return record;
    });

    await dispatchNotificationEvent({
      eventType: "mentor.assigned",
      recipients: [{ userId: user.id, email: user.email, firstName: user.firstName }],
      senderId: req.user!.id,
      courseId,
      title: `Course blueprint assigned: ${course.title}`,
      body: autoAccept
        ? `You have been assigned to author and mentor ${course.title}.`
        : `You have been invited to author and mentor ${course.title}. Accept the assignment in your Mentor Studio to unlock content authoring.`,
      actionUrl: `/dashboard/mentor/courses/${course.slug}`,
      emailSubject: `Mentor assignment: ${course.title}`,
      idempotencyScope: `mentor-assign:${courseId}:${user.id}:${Date.now()}`,
    });

    audit(req.user!.id, "blueprint.mentor_assigned", "course", courseId, { userId, autoAccept });
    res.status(201).json({ success: true, data: { participant } });
  },
);

export default router;
