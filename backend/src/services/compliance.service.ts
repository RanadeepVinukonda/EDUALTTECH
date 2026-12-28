import { prisma } from "../lib/prisma.js";
import type { UnitContentType } from "@prisma/client";

export interface RequirementComplianceItem {
  requirementId: string;
  weekNumber: number;
  weekTitle: string;
  moduleTitle: string;
  title: string;
  isMandatory: boolean;
  requiredContentTypes: UnitContentType[];
  fulfilmentStatus: "FULFILLED" | "MISSING" | "INVALID" | "EXEMPTED";
  missingItems: string[];
  invalidReasons: string[];
  exceptionReason: string | null;
  matchedLessonIds: string[];
}

export interface BlueprintComplianceReport {
  courseId: string;
  courseVersionId: string;
  blueprintVersionId: string;
  blueprintVersionNumber: number;
  totalRequirements: number;
  mandatoryRequirements: number;
  fulfilledCount: number;
  missingCount: number;
  invalidCount: number;
  exemptedCount: number;
  completionPct: number;
  canSubmitForReview: boolean;
  hasOrientationIntro: boolean;
  hasLearningOutcomes: boolean;
  items: RequirementComplianceItem[];
}

function lessonHasValidReading(l: {
  textContent: string | null;
  resourceArticleId: string | null;
  readingContent: { wordCount: number } | null;
}): boolean {
  if (l.readingContent && l.readingContent.wordCount > 0) return true;
  if ((l.textContent ?? "").trim().length >= 20) return true;
  if (l.resourceArticleId) return true;
  return false;
}

function lessonHasValidVideo(l: {
  videoPath: string | null;
  contentUrl: string | null;
  videoContent: { videoPath: string | null; externalUrl: string | null; sourceType: string } | null;
}): boolean {
  if (l.videoContent && (l.videoContent.videoPath || l.videoContent.externalUrl)) return true;
  if (l.videoPath || l.contentUrl) return true;
  return false;
}

/**
 * Evaluates every BlueprintRequirement against actual CourseVersion records
 * (never relies on a manual completion percentage).
 */
export async function evaluateBlueprintCompliance(courseVersionId: string): Promise<BlueprintComplianceReport> {
  const version = await prisma.courseVersion.findUnique({
    where: { id: courseVersionId },
    include: {
      course: { select: { id: true, learningOutcomes: true, description: true } },
      blueprintVersion: {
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
      lessons: {
        include: {
          readingContent: { select: { wordCount: true } },
          videoContent: { select: { sourceType: true, videoPath: true, externalUrl: true, durationSeconds: true } },
          meetings: { where: { status: { not: "CANCELLED" } }, select: { id: true, meetingKind: true, meetingUrl: true, scheduledAt: true } },
          resources: { select: { id: true } },
          assignments: {
            include: {
              rubric: { include: { criteria: { select: { weightPct: true } } } },
            },
          },
        },
      },
      assignments: {
        include: {
          rubric: { include: { criteria: { select: { weightPct: true } } } },
        },
      },
      projects: {
        include: {
          milestones: { select: { id: true, title: true } },
          rubric: { include: { criteria: { select: { weightPct: true } } } },
        },
      },
      meetings: { where: { status: { not: "CANCELLED" } }, select: { id: true, lessonId: true, meetingKind: true, meetingUrl: true } },
      complianceExceptions: true,
    },
  });

  if (!version) {
    throw new Error(`CourseVersion ${courseVersionId} not found`);
  }

  const introObj = (version.introJson ?? {}) as Record<string, unknown>;
  const hasOrientationIntro = Boolean(
    typeof introObj.welcomeMessage === "string" && introObj.welcomeMessage.trim().length >= 10,
  );
  const outcomesMeta = ((version.blueprintVersion.metadataSnapshotJson ?? {}) as Record<string, unknown>).learningOutcomes;
  const hasLearningOutcomes =
    (Array.isArray(outcomesMeta) && outcomesMeta.length > 0) || version.course.learningOutcomes.length > 0;

  const exceptionMap = new Map(version.complianceExceptions.map((e) => [e.requirementId, e.reason]));
  const items: RequirementComplianceItem[] = [];

  for (const week of version.blueprintVersion.weeks) {
    for (const mod of week.modules) {
      for (const req of mod.requirements) {
        const matchedLessons = version.lessons.filter((l) => l.blueprintRequirementId === req.id);
        const missingItems: string[] = [];
        const invalidReasons: string[] = [];

        for (const contentType of req.requiredContentTypes) {
          switch (contentType) {
            case "INTRODUCTION": {
              const hasIntroLesson = matchedLessons.some(
                (l) => lessonHasValidReading(l) || lessonHasValidVideo(l),
              );
              if (!hasOrientationIntro && !hasIntroLesson) {
                missingItems.push("Course orientation welcome/intro");
              }
              break;
            }
            case "READING": {
              const hasReading = matchedLessons.some((l) => lessonHasValidReading(l));
              if (!hasReading) missingItems.push("Structured reading content");
              break;
            }
            case "VIDEO": {
              const hasVideo = matchedLessons.some((l) => lessonHasValidVideo(l));
              if (!hasVideo) missingItems.push("Recorded or embedded video lesson");
              break;
            }
            case "LIVE_SESSION":
            case "DOUBT_SESSION": {
              const linked = matchedLessons.flatMap((l) => l.meetings);
              const anySession = linked.length > 0 || version.meetings.some((m) =>
                contentType === "DOUBT_SESSION" ? m.meetingKind === "DOUBT_SESSION" : true,
              );
              if (!anySession) missingItems.push(contentType === "DOUBT_SESSION" ? "Doubt-clearing session" : "Live session");
              break;
            }
            case "ASSIGNMENT":
            case "PRACTICAL_EXERCISE": {
              const matchedAssignments = version.assignments.filter(
                (a) => a.blueprintRequirementId === req.id || matchedLessons.some((l) => l.id === a.lessonId),
              );
              if (matchedAssignments.length === 0) {
                missingItems.push("Graded assignment or practical exercise");
              } else {
                for (const a of matchedAssignments) {
                  if (!a.instructions.trim() || !a.problemStatement.trim()) {
                    invalidReasons.push(`Assignment "${a.title}" lacks complete instructions or problem statement`);
                  }
                  if (a.rubric) {
                    const weightSum = a.rubric.criteria.reduce((s, c) => s + c.weightPct, 0);
                    if (Math.abs(weightSum - 100) > 0.05) {
                      invalidReasons.push(`Assignment rubric "${a.rubric.title}" weights do not sum to 100%`);
                    }
                  }
                }
              }
              break;
            }
            case "PROJECT": {
              const matchedProjects = version.projects.filter(
                (p) => (req.projectSpec && p.blueprintProjectSpecId === req.projectSpec.id) || version.projects.length > 0,
              );
              if (matchedProjects.length === 0) {
                missingItems.push("Detailed professional project specification");
              } else {
                for (const p of matchedProjects) {
                  if (!p.problemStatement.trim() || p.milestones.length === 0) {
                    invalidReasons.push(`Project "${p.title}" requires a problem statement and at least 1 milestone`);
                  }
                  if (!p.rubric || p.rubric.criteria.length === 0) {
                    invalidReasons.push(`Project "${p.title}" requires an evaluation rubric`);
                  } else {
                    const sum = p.rubric.criteria.reduce((s, c) => s + c.weightPct, 0);
                    if (Math.abs(sum - 100) > 0.05) {
                      invalidReasons.push(`Project "${p.title}" rubric weights sum to ${sum}% instead of 100%`);
                    }
                  }
                }
              }
              break;
            }
            case "EXTERNAL_RESOURCE": {
              const hasRes = matchedLessons.some((l) => l.resources.length > 0 || Boolean(l.contentUrl));
              if (!hasRes) missingItems.push("Supporting resource attachment or reference link");
              break;
            }
          }
        }

        const exceptionReason = exceptionMap.get(req.id) ?? null;
        let fulfilmentStatus: RequirementComplianceItem["fulfilmentStatus"] = "FULFILLED";
        if (exceptionReason) {
          fulfilmentStatus = "EXEMPTED";
        } else if (invalidReasons.length > 0) {
          fulfilmentStatus = "INVALID";
        } else if (missingItems.length > 0) {
          fulfilmentStatus = "MISSING";
        }

        items.push({
          requirementId: req.id,
          weekNumber: week.weekNumber,
          weekTitle: week.title,
          moduleTitle: mod.title,
          title: req.title,
          isMandatory: req.isMandatory,
          requiredContentTypes: req.requiredContentTypes,
          fulfilmentStatus,
          missingItems,
          invalidReasons,
          exceptionReason,
          matchedLessonIds: matchedLessons.map((l) => l.id),
        });
      }
    }
  }

  const mandatoryItems = items.filter((i) => i.isMandatory);
  const fulfilledCount = items.filter((i) => i.fulfilmentStatus === "FULFILLED").length;
  const exemptedCount = items.filter((i) => i.fulfilmentStatus === "EXEMPTED").length;
  const invalidCount = items.filter((i) => i.fulfilmentStatus === "INVALID").length;
  const missingCount = items.filter((i) => i.fulfilmentStatus === "MISSING").length;

  const mandatoryBlocking = mandatoryItems.filter(
    (i) => i.fulfilmentStatus === "MISSING" || i.fulfilmentStatus === "INVALID",
  );
  const completionPct =
    mandatoryItems.length === 0
      ? 100
      : Math.round(
          ((mandatoryItems.length - mandatoryBlocking.length) / mandatoryItems.length) * 100,
        );

  return {
    courseId: version.courseId,
    courseVersionId: version.id,
    blueprintVersionId: version.blueprintVersionId,
    blueprintVersionNumber: version.blueprintVersion.versionNumber,
    totalRequirements: items.length,
    mandatoryRequirements: mandatoryItems.length,
    fulfilledCount,
    missingCount,
    invalidCount,
    exemptedCount,
    completionPct,
    canSubmitForReview: mandatoryBlocking.length === 0 && hasLearningOutcomes,
    hasOrientationIntro,
    hasLearningOutcomes,
    items,
  };
}
