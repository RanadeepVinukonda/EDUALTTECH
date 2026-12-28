import { prisma } from "../lib/prisma.js";
import { evaluateBlueprintCompliance, type BlueprintComplianceReport } from "./compliance.service.js";

export interface QaIssue {
  severity: "BLOCKER" | "WARNING";
  targetType: string;
  targetId: string;
  message: string;
}

export interface CourseQaReport {
  canPublish: boolean;
  blockers: QaIssue[];
  warnings: QaIssue[];
  compliance: BlueprintComplianceReport;
  metrics: {
    totalWeeks: number;
    totalModules: number;
    totalLessons: number;
    estimatedLearningMinutes: number;
    readingCount: number;
    videoCount: number;
    assignmentCount: number;
    projectCount: number;
    liveSessionCount: number;
  };
}

/**
 * Validates all structural, pedagogical, rubric, deadline, and media metadata
 * rules for a CourseVersion, separating publication blockers from warnings.
 */
export async function runCourseQualityAssurance(courseVersionId: string): Promise<CourseQaReport> {
  const [compliance, version] = await Promise.all([
    evaluateBlueprintCompliance(courseVersionId),
    prisma.courseVersion.findUnique({
      where: { id: courseVersionId },
      include: {
        course: true,
        blueprintVersion: {
          include: {
            weeks: {
              orderBy: { weekNumber: "asc" },
              include: {
                modules: {
                  include: {
                    requirements: true,
                  },
                },
              },
            },
          },
        },
        lessons: {
          include: {
            readingContent: { select: { wordCount: true } },
            videoContent: { select: { durationSeconds: true, transcriptText: true, sourceType: true } },
            resources: { select: { id: true, url: true } },
          },
        },
        assignments: {
          include: {
            rubric: { include: { criteria: true } },
          },
        },
        projects: {
          include: {
            milestones: true,
            rubric: { include: { criteria: true } },
          },
        },
        meetings: { where: { status: { not: "CANCELLED" } } },
      },
    }),
  ]);

  if (!version) throw new Error("CourseVersion not found");

  const blockers: QaIssue[] = [];
  const warnings: QaIssue[] = [];

  if (!version.course.description || version.course.description.trim().length < 20) {
    blockers.push({
      severity: "BLOCKER",
      targetType: "COURSE",
      targetId: version.course.id,
      message: "Course description is missing or too brief (< 20 characters).",
    });
  }

  if (!compliance.hasLearningOutcomes) {
    blockers.push({
      severity: "BLOCKER",
      targetType: "COURSE",
      targetId: version.course.id,
      message: "Define at least one course learning outcome before publishing.",
    });
  }

  if (!compliance.hasOrientationIntro) {
    warnings.push({
      severity: "WARNING",
      targetType: "COURSE",
      targetId: version.course.id,
      message: "Course orientation / welcome message is empty; learners benefit from a clear kickoff note.",
    });
  }

  for (const item of compliance.items) {
    if (item.isMandatory && (item.fulfilmentStatus === "MISSING" || item.fulfilmentStatus === "INVALID")) {
      blockers.push({
        severity: "BLOCKER",
        targetType: "BLUEPRINT_REQUIREMENT",
        targetId: item.requirementId,
        message: `${item.weekTitle} · "${item.title}": ${[...item.missingItems, ...item.invalidReasons].join("; ")}`,
      });
    }
  }

  const totalWeeks = version.blueprintVersion.weeks.length;
  let totalModules = 0;
  let estimatedLearningMinutes = 0;
  const weekMinutes: number[] = [];

  for (const week of version.blueprintVersion.weeks) {
    totalModules += week.modules.length;
    let wm = 0;
    for (const m of week.modules) {
      for (const r of m.requirements) wm += r.expectedMinutes;
    }
    estimatedLearningMinutes += wm;
    weekMinutes.push(wm);
    if (wm === 0) {
      warnings.push({
        severity: "WARNING",
        targetType: "WEEK",
        targetId: week.id,
        message: `${week.title} has 0 estimated learning minutes.`,
      });
    } else if (wm > 900) {
      warnings.push({
        severity: "WARNING",
        targetType: "WEEK",
        targetId: week.id,
        message: `${week.title} exceeds 15 hours (${Math.round(wm / 60)}h) — consider balancing workload.`,
      });
    }
  }

  const avgWeekMinutes = totalWeeks > 0 ? estimatedLearningMinutes / totalWeeks : 0;
  if (avgWeekMinutes > 0 && weekMinutes.some((m) => m > avgWeekMinutes * 2 && m > 420)) {
    warnings.push({
      severity: "WARNING",
      targetType: "COURSE",
      targetId: version.course.id,
      message: "Weekly workload distribution is uneven across weeks.",
    });
  }

  for (const lesson of version.lessons) {
    if (lesson.readingContent && lesson.readingContent.wordCount < 60) {
      warnings.push({
        severity: "WARNING",
        targetType: "READING",
        targetId: lesson.id,
        message: `Reading in "${lesson.title}" has only ${lesson.readingContent.wordCount} words.`,
      });
    }
    if (lesson.videoContent && !lesson.videoContent.durationSeconds) {
      warnings.push({
        severity: "WARNING",
        targetType: "VIDEO",
        targetId: lesson.id,
        message: `Video metadata (duration) is missing on "${lesson.title}".`,
      });
    }
    for (const r of lesson.resources) {
      if (r.url && !/^https?:\/\//i.test(r.url)) {
        blockers.push({
          severity: "BLOCKER",
          targetType: "RESOURCE",
          targetId: r.id,
          message: `Invalid resource URL on "${lesson.title}".`,
        });
      }
    }
  }

  const nowMs = Date.now();
  for (const a of version.assignments) {
    if (a.deadlineAt && a.deadlineAt.getTime() < nowMs - 86400_000) {
      warnings.push({
        severity: "WARNING",
        targetType: "ASSIGNMENT",
        targetId: a.id,
        message: `Assignment "${a.title}" deadline (${a.deadlineAt.toISOString().slice(0, 10)}) is in the past.`,
      });
    }
    if (a.rubric) {
      const sum = a.rubric.criteria.reduce((s, c) => s + c.weightPct, 0);
      if (Math.abs(sum - 100) > 0.05) {
        blockers.push({
          severity: "BLOCKER",
          targetType: "ASSIGNMENT",
          targetId: a.id,
          message: `Assignment "${a.title}" rubric weights sum to ${sum}% (must be 100%).`,
        });
      }
    }
  }

  for (const p of version.projects) {
    if (p.milestones.length === 0) {
      blockers.push({
        severity: "BLOCKER",
        targetType: "PROJECT",
        targetId: p.id,
        message: `Project "${p.title}" must define at least one milestone.`,
      });
    }
    if (!p.rubric || p.rubric.criteria.length === 0) {
      blockers.push({
        severity: "BLOCKER",
        targetType: "PROJECT",
        targetId: p.id,
        message: `Project "${p.title}" is missing evaluation criteria.`,
      });
    } else {
      const sum = p.rubric.criteria.reduce((s, c) => s + c.weightPct, 0);
      if (Math.abs(sum - 100) > 0.05) {
        blockers.push({
          severity: "BLOCKER",
          targetType: "PROJECT",
          targetId: p.id,
          message: `Project "${p.title}" rubric weights sum to ${sum}% (must be 100%).`,
        });
      }
    }
  }

  return {
    canPublish: blockers.length === 0,
    blockers,
    warnings,
    compliance,
    metrics: {
      totalWeeks,
      totalModules,
      totalLessons: version.lessons.length,
      estimatedLearningMinutes,
      readingCount: version.lessons.filter((l) => Boolean(l.readingContent || l.textContent)).length,
      videoCount: version.lessons.filter((l) => Boolean(l.videoContent || l.videoPath || l.contentUrl)).length,
      assignmentCount: version.assignments.length,
      projectCount: version.projects.length,
      liveSessionCount: version.meetings.length,
    },
  };
}
