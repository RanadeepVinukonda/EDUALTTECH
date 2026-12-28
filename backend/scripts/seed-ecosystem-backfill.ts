import "dotenv/config";
import { PrismaClient, type UnitContentType } from "@prisma/client";
import { DEFAULT_COMPLETION_RULES, BUILT_IN_TEMPLATES } from "../src/services/templates.service.js";

const db = new PrismaClient();

function mapLessonUnitType(t: string): UnitContentType {
  if (t === "VIDEO") return "VIDEO";
  if (t === "PROJECT") return "PROJECT";
  return "READING";
}

export async function runEcosystemBackfill(): Promise<{ templates: number; coursesBackfilled: number }> {
  console.log("[backfill] Seeding templates...");
  for (const tpl of BUILT_IN_TEMPLATES) {
    await db.courseTemplate.upsert({
      where: { slug: tpl.slug },
      update: {
        name: tpl.name,
        description: tpl.description,
        durationWeeks: tpl.durationWeeks,
        isSystem: true,
        structureJson: tpl.structureJson as never,
      },
      create: {
        slug: tpl.slug,
        name: tpl.name,
        description: tpl.description,
        durationWeeks: tpl.durationWeeks,
        isSystem: true,
        structureJson: tpl.structureJson as never,
      },
    });
    console.log("[backfill] Template ready:", tpl.slug);
  }

  const courses = await db.course.findMany({
    include: {
      chapters: {
        orderBy: { order: "asc" },
        include: {
          topics: {
            orderBy: { order: "asc" },
            include: {
              lessons: { orderBy: { order: "asc" } },
            },
          },
        },
      },
      blueprint: true,
    },
  });

  let coursesBackfilled = 0;

  for (const course of courses) {
    await db.courseParticipant.updateMany({
      where: { courseId: course.id, role: "MENTOR", status: "ACTIVE", mentorOfferStatus: null },
      data: { mentorOfferStatus: "ACCEPTED", mentorRespondedAt: new Date() },
    });

    if (course.blueprint) continue;

    const bp = await db.courseBlueprint.create({
      data: {
        courseId: course.id,
        currentVersionNumber: 1,
        createdById: course.createdById,
      },
    });

    const bv = await db.blueprintVersion.create({
      data: {
        blueprintId: bp.id,
        versionNumber: 1,
        status: "PUBLISHED",
        isImmutable: true,
        metadataSnapshotJson: {
          title: course.title,
          category: course.category,
          level: course.level,
          durationHours: course.durationHours,
          learningOutcomes: course.learningOutcomes,
          prerequisites: course.prerequisites,
          targetAudience: course.targetAudience,
          skillsGained: course.skillsGained,
        },
        completionRulesJson: DEFAULT_COMPLETION_RULES as never,
        publishedById: course.createdById,
        publishedAt: new Date(),
      },
    });

    const cvStatus =
      course.status === "PUBLISHED" ? "PUBLISHED" : course.status === "ARCHIVED" ? "ARCHIVED" : "DRAFT";

    const cv = await db.courseVersion.create({
      data: {
        courseId: course.id,
        blueprintVersionId: bv.id,
        versionNumber: 1,
        status: cvStatus,
        introJson: {
          welcomeMessage: course.roadmapSummary || course.description,
          expectations: course.learningOutcomes,
          prerequisites: course.prerequisites,
          tools: course.recommendedTools,
        },
        createdById: course.createdById,
        ...(course.status === "PUBLISHED" ? { publishedById: course.createdById, publishedAt: new Date() } : {}),
      },
    });

    for (let wi = 0; wi < course.chapters.length; wi += 1) {
      const ch = course.chapters[wi];
      const bw = await db.blueprintWeek.create({
        data: {
          blueprintVersionId: bv.id,
          weekNumber: wi + 1,
          title: ch.title,
          summary: ch.summary,
        },
      });
      for (let mi = 0; mi < ch.topics.length; mi += 1) {
        const top = ch.topics[mi];
        const bm = await db.blueprintModule.create({
          data: {
            weekId: bw.id,
            order: mi + 1,
            title: top.title,
            description: top.summary,
          },
        });
        for (let li = 0; li < top.lessons.length; li += 1) {
          const lesson = top.lessons[li];
          const ut = mapLessonUnitType(lesson.type);
          const req = await db.blueprintRequirement.create({
            data: {
              moduleId: bm.id,
              order: li + 1,
              title: lesson.title,
              learningObjective: lesson.learningObjective,
              requiredContentTypes: [ut],
              expectedMinutes: lesson.estimatedMinutes ?? 30,
              isMandatory: lesson.isMandatory,
            },
          });
          await db.lesson.update({
            where: { id: lesson.id },
            data: {
              courseVersionId: cv.id,
              blueprintRequirementId: req.id,
              unitType: ut,
            },
          });
        }
      }
    }

    await db.courseParticipant.updateMany({
      where: { courseId: course.id, role: "LEARNER", courseVersionId: null },
      data: { courseVersionId: cv.id },
    });

    const lifecycleStatus =
      course.status === "PUBLISHED"
        ? "PUBLISHED"
        : course.status === "ARCHIVED"
          ? "ARCHIVED"
          : "CONTENT_IN_PROGRESS";

    await db.course.update({
      where: { id: course.id },
      data: {
        lifecycleStatus,
        activeBlueprintVersionId: bv.id,
        ...(course.status === "PUBLISHED" ? { activePublishedVersionId: cv.id } : {}),
      },
    });

    coursesBackfilled += 1;
    console.log(`[backfill] Backfilled course: ${course.slug}`);
  }

  const templates = await db.courseTemplate.count();
  return { templates, coursesBackfilled };
}

runEcosystemBackfill()
  .then(async (r) => {
    console.log("[backfill] Completed:", r);
    await db.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[backfill] Failed:", err);
    await db.$disconnect();
    process.exit(1);
  });
