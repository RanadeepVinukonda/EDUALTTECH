import { randomUUID } from "node:crypto";
import { prisma } from "../lib/prisma.js";
import { DEFAULT_COMPLETION_RULES, type CompletionRulesConfig } from "./templates.service.js";
import { dispatchNotificationEvent } from "./notifications.service.js";

export interface CompletionEvaluationResult {
  participantId: string;
  courseId: string;
  overallPct: number;
  lessonsPct: number;
  assignmentsPct: number;
  projectsPct: number;
  attendancePct: number;
  isEligibleForCertificate: boolean;
  unmetConditions: string[];
  nextIncompleteAction: {
    kind: "LESSON" | "ASSIGNMENT" | "PROJECT" | "LIVE_SESSION" | "COMPLETED";
    id?: string;
    title: string;
  };
}

/**
 * Evaluates a learner's CourseParticipant record against the active BlueprintVersion
 * completionRulesJson. Never issues a certificate solely for viewing the last lesson.
 */
export async function evaluateParticipantCompletion(
  participantId: string,
  options: { issueCertificateIfEligible?: boolean } = {},
): Promise<CompletionEvaluationResult> {
  const participant = await prisma.courseParticipant.findUnique({
    where: { id: participantId },
    include: {
      user: { select: { id: true, firstName: true, lastName: true, email: true } },
      course: {
        select: {
          id: true,
          slug: true,
          title: true,
          activePublishedVersionId: true,
          participants: {
            where: { role: "MENTOR", status: "ACTIVE" },
            include: { user: { select: { firstName: true, lastName: true } } },
          },
        },
      },
      courseVersion: {
        include: {
          blueprintVersion: { select: { completionRulesJson: true } },
          lessons: { where: { isPublished: true }, orderBy: { order: "asc" } },
          assignments: { where: { isPublished: true } },
          projects: {
            where: { isPublished: true },
            include: { milestones: { orderBy: { order: "asc" } } },
          },
          meetings: { where: { status: { not: "CANCELLED" }, sessionKind: "COHORT_CLASS" } },
        },
      },
      progress: { select: { lessonId: true } },
      videoProgress: true,
      assignmentSubmissions: { where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "GRADED", "ACCEPTED"] } } },
      projectSubmissions: { where: { status: { in: ["SUBMITTED", "UNDER_REVIEW", "ACCEPTED", "GRADED"] } } },
      certificate: true,
    },
  });

  if (!participant) {
    throw new Error("Participant not found");
  }

  // Fallback to published course lessons when participant has no version pinned (legacy enrollments).
  const version = participant.courseVersion;
  const rulesRaw = (version?.blueprintVersion.completionRulesJson ?? {}) as Partial<CompletionRulesConfig>;
  const rules: CompletionRulesConfig = { ...DEFAULT_COMPLETION_RULES, ...rulesRaw };

  const publishedLessons = version
    ? version.lessons
    : await prisma.lesson.findMany({
        where: { courseId: participant.courseId, isPublished: true },
        orderBy: [{ topic: { chapter: { order: "asc" } } }, { topic: { order: "asc" } }, { order: "asc" }],
      });

  const mandatoryLessons = publishedLessons.filter((l) => l.isMandatory !== false);
  const completedLessonIds = new Set(participant.progress.map((p) => p.lessonId));
  const videoMap = new Map(participant.videoProgress.map((vp) => [vp.lessonId, vp]));

  let doneLessons = 0;
  let firstIncompleteLesson: { id: string; title: string } | null = null;

  for (const lesson of mandatoryLessons) {
    const isVideoLesson = lesson.type === "VIDEO" || Boolean(lesson.videoPath);
    const vp = videoMap.get(lesson.id);
    const lessonDone = completedLessonIds.has(lesson.id) || (isVideoLesson && Boolean(vp && vp.completionPct >= rules.minVideoWatchPct));
    if (lessonDone) {
      doneLessons += 1;
    } else if (!firstIncompleteLesson) {
      firstIncompleteLesson = { id: lesson.id, title: lesson.title };
    }
  }
  const lessonsPct = mandatoryLessons.length === 0 ? 100 : Math.round((doneLessons / mandatoryLessons.length) * 100);

  // Assignments
  const assignments = version?.assignments ?? [];
  const subByAssignment = new Map<string, typeof participant.assignmentSubmissions>();
  for (const sub of participant.assignmentSubmissions) {
    const arr = subByAssignment.get(sub.assignmentId) ?? [];
    arr.push(sub);
    subByAssignment.set(sub.assignmentId, arr);
  }
  let submittedAssignCount = 0;
  let gradedScoreSum = 0;
  let gradedScoreCount = 0;
  let firstIncompleteAssignment: { id: string; title: string } | null = null;

  for (const a of assignments) {
    const subs = subByAssignment.get(a.id) ?? [];
    if (subs.length > 0) {
      submittedAssignCount += 1;
      const best = subs.reduce<number | null>((mx, s) => {
        if (typeof s.score !== "number") return mx;
        const pct = a.maxMarks > 0 ? (s.score / a.maxMarks) * 100 : 0;
        return mx === null || pct > mx ? pct : mx;
      }, null);
      if (best !== null) {
        gradedScoreSum += best;
        gradedScoreCount += 1;
      }
    } else if (!firstIncompleteAssignment) {
      firstIncompleteAssignment = { id: a.id, title: a.title };
    }
  }
  const assignmentsPct = assignments.length === 0 ? 100 : Math.round((submittedAssignCount / assignments.length) * 100);
  const avgAssignmentPct = gradedScoreCount > 0 ? gradedScoreSum / gradedScoreCount : 100;

  // Projects & Milestones
  const projects = version?.projects ?? [];
  const requiredMilestones = projects.flatMap((p) => p.milestones.filter((m) => m.isRequired));
  const acceptedMilestoneIds = new Set(
    participant.projectSubmissions.filter((s) => s.milestoneId && s.status === "ACCEPTED").map((s) => s.milestoneId!),
  );
  const acceptedFinalProjectIds = new Set(
    participant.projectSubmissions.filter((s) => !s.milestoneId && s.status === "ACCEPTED").map((s) => s.projectId),
  );

  const acceptedMilestonesCount = requiredMilestones.filter((m) => acceptedMilestoneIds.has(m.id)).length;
  const acceptedProjectsCount = projects.filter((p) => acceptedFinalProjectIds.has(p.id)).length;
  const projectTotalSteps = requiredMilestones.length + projects.length;
  const projectDoneSteps = acceptedMilestonesCount + acceptedProjectsCount;
  const projectsPct = projectTotalSteps === 0 ? 100 : Math.round((projectDoneSteps / projectTotalSteps) * 100);

  let firstIncompleteProject: { id: string; title: string } | null = null;
  if (projects.length > 0 && acceptedProjectsCount < projects.length) {
    const p = projects.find((pr) => !acceptedFinalProjectIds.has(pr.id)) ?? projects[0];
    if (p) firstIncompleteProject = { id: p.id, title: p.title };
  }

  // Live session attendance
  const cohortMeetings = version?.meetings ?? [];
  let attendancePct = 100;
  if (cohortMeetings.length > 0 && rules.minLiveAttendancePct > 0) {
    const attended = await prisma.sessionAttendance.count({
      where: {
        userId: participant.userId,
        meetingId: { in: cohortMeetings.map((m) => m.id) },
        status: { in: ["JOINED", "ATTENDED"] },
      },
    });
    attendancePct = Math.round((attended / cohortMeetings.length) * 100);
  }

  const unmetConditions: string[] = [];
  if (rules.requireAllMandatoryLessons && lessonsPct < 100) {
    unmetConditions.push(`Complete mandatory lessons (${doneLessons}/${mandatoryLessons.length})`);
  }
  if (rules.requireRequiredAssignmentsSubmitted && assignments.length > 0 && assignmentsPct < 100) {
    unmetConditions.push(`Submit all required assignments (${submittedAssignCount}/${assignments.length})`);
  }
  if (assignments.length > 0 && gradedScoreCount > 0 && avgAssignmentPct < rules.minAssignmentAveragePct) {
    unmetConditions.push(`Achieve >= ${rules.minAssignmentAveragePct}% average on assignments`);
  }
  if (rules.requireAllRequiredMilestonesAccepted && requiredMilestones.length > 0 && acceptedMilestonesCount < requiredMilestones.length) {
    unmetConditions.push(`Complete required project milestones (${acceptedMilestonesCount}/${requiredMilestones.length})`);
  }
  if (rules.requireFinalProjectAccepted && projects.length > 0 && acceptedProjectsCount < projects.length) {
    unmetConditions.push(`Final capstone project accepted by mentor`);
  }
  if (rules.minLiveAttendancePct > 0 && cohortMeetings.length > 0 && attendancePct < rules.minLiveAttendancePct) {
    unmetConditions.push(`Meet live session attendance minimum (${attendancePct}% / ${rules.minLiveAttendancePct}%)`);
  }

  // Weighted overall percentage across configured buckets
  const activeBuckets: number[] = [];
  if (mandatoryLessons.length > 0) activeBuckets.push(lessonsPct);
  if (assignments.length > 0) activeBuckets.push(assignmentsPct);
  if (projects.length > 0) activeBuckets.push(projectsPct);
  if (cohortMeetings.length > 0 && rules.minLiveAttendancePct > 0) activeBuckets.push(attendancePct);
  const overallPct = activeBuckets.length === 0 ? 0 : Math.round(activeBuckets.reduce((a, b) => a + b, 0) / activeBuckets.length);

  const isEligibleForCertificate = unmetConditions.length === 0 && (mandatoryLessons.length > 0 || assignments.length > 0 || projects.length > 0);

  let nextIncompleteAction: CompletionEvaluationResult["nextIncompleteAction"] = {
    kind: "COMPLETED",
    title: "All course requirements completed",
  };
  if (firstIncompleteLesson) {
    nextIncompleteAction = { kind: "LESSON", id: firstIncompleteLesson.id, title: firstIncompleteLesson.title };
  } else if (firstIncompleteAssignment) {
    nextIncompleteAction = { kind: "ASSIGNMENT", id: firstIncompleteAssignment.id, title: firstIncompleteAssignment.title };
  } else if (firstIncompleteProject) {
    nextIncompleteAction = { kind: "PROJECT", id: firstIncompleteProject.id, title: firstIncompleteProject.title };
  }

  await prisma.$transaction(async (tx) => {
    await tx.courseProgressSnapshot.upsert({
      where: { participantId: participant.id },
      update: {
        overallPct,
        lessonsPct,
        assignmentsPct,
        projectsPct,
        attendancePct,
        isEligibleForCertificate,
        breakdownJson: { unmetConditions, nextIncompleteAction, rules } as never,
        evaluatedAt: new Date(),
      },
      create: {
        participantId: participant.id,
        overallPct,
        lessonsPct,
        assignmentsPct,
        projectsPct,
        attendancePct,
        isEligibleForCertificate,
        breakdownJson: { unmetConditions, nextIncompleteAction, rules } as never,
      },
    });

    await tx.courseParticipant.update({
      where: { id: participant.id },
      data: {
        progressPct: overallPct,
        lastActiveAt: new Date(),
        ...(isEligibleForCertificate && !participant.completedAt
          ? { status: "COMPLETED", completedAt: new Date() }
          : {}),
      },
    });
  });

  if (options.issueCertificateIfEligible && isEligibleForCertificate && !participant.certificate) {
    const code = `EAT-${new Date().getFullYear()}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const mentorNames = participant.course.participants
      .map((m) => `${m.user.firstName} ${m.user.lastName}`.trim())
      .filter(Boolean)
      .join(", ") || "EduAltTech Faculty";
    const learnerName = `${participant.user.firstName} ${participant.user.lastName}`.trim() || participant.user.email;

    const cert = await prisma.certificate.create({
      data: {
        certificateNumber: code,
        participantId: participant.id,
        userId: participant.userId,
        courseId: participant.courseId,
        courseVersionId: participant.courseVersionId,
        learnerName,
        courseTitle: participant.course.title,
        mentorNames,
        completionRulesSnapshotJson: rules as never,
      },
    });

    await dispatchNotificationEvent({
      eventType: "course.completed",
      recipients: [{ userId: participant.userId, email: participant.user.email, firstName: participant.user.firstName }],
      courseId: participant.courseId,
      title: "Certificate issued!",
      body: `Congratulations! Your verified certificate (${cert.certificateNumber}) for ${participant.course.title} is ready.`,
      actionUrl: `/certificates/${cert.certificateNumber}`,
      emailSubject: `Your EduAltTech certificate — ${participant.course.title}`,
      idempotencyScope: `cert:${cert.id}`,
    });
  }

  return {
    participantId: participant.id,
    courseId: participant.courseId,
    overallPct,
    lessonsPct,
    assignmentsPct,
    projectsPct,
    attendancePct,
    isEligibleForCertificate,
    unmetConditions,
    nextIncompleteAction,
  };
}
