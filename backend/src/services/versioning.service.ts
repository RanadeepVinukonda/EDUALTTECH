import { prisma } from "../lib/prisma.js";

export interface BlueprintDiffReport {
  fromVersionNumber: number;
  toVersionNumber: number;
  addedRequirements: Array<{ id: string; title: string; weekNumber: number }>;
  removedRequirements: Array<{ id: string; title: string; weekNumber: number }>;
  modifiedRequirements: Array<{ id: string; title: string; changes: string[] }>;
}

export interface CourseVersionDiffReport {
  fromVersionId: string;
  toVersionId: string;
  fromVersionNumber: number;
  toVersionNumber: number;
  addedLessons: Array<{ id: string; title: string }>;
  removedLessons: Array<{ id: string; title: string; impactedProgressCount: number }>;
  modifiedLessons: Array<{ id: string; title: string }>;
  addedAssignments: Array<{ id: string; title: string }>;
  removedAssignments: Array<{ id: string; title: string; impactedSubmissionCount: number }>;
  addedProjects: Array<{ id: string; title: string }>;
  removedProjects: Array<{ id: string; title: string; impactedSubmissionCount: number }>;
  impactedLearnersCount: number;
}

export async function compareBlueprintVersions(
  fromVersionId: string,
  toVersionId: string,
): Promise<BlueprintDiffReport> {
  const [fromV, toV] = await Promise.all([
    prisma.blueprintVersion.findUnique({
      where: { id: fromVersionId },
      include: { weeks: { include: { modules: { include: { requirements: true } } } } },
    }),
    prisma.blueprintVersion.findUnique({
      where: { id: toVersionId },
      include: { weeks: { include: { modules: { include: { requirements: true } } } } },
    }),
  ]);
  if (!fromV || !toV) throw new Error("Blueprint versions not found");

  type FlatReq = {
    id: string;
    key: string;
    title: string;
    weekNumber: number;
    isMandatory: boolean;
    types: string;
    minutes: number;
  };

  const flatten = (v: typeof fromV): Map<string, FlatReq> => {
    const m = new Map<string, FlatReq>();
    for (const w of v.weeks) {
      for (const mod of w.modules) {
        for (const r of mod.requirements) {
          const key = `${w.weekNumber}::${mod.order}::${r.title.trim().toLowerCase()}`;
          m.set(key, {
            id: r.id,
            key,
            title: r.title,
            weekNumber: w.weekNumber,
            isMandatory: r.isMandatory,
            types: [...r.requiredContentTypes].sort().join(","),
            minutes: r.expectedMinutes,
          });
        }
      }
    }
    return m;
  };

  const oldMap = flatten(fromV);
  const newMap = flatten(toV);

  const addedRequirements: BlueprintDiffReport["addedRequirements"] = [];
  const removedRequirements: BlueprintDiffReport["removedRequirements"] = [];
  const modifiedRequirements: BlueprintDiffReport["modifiedRequirements"] = [];

  for (const [key, item] of newMap.entries()) {
    const prev = oldMap.get(key);
    if (!prev) {
      addedRequirements.push({ id: item.id, title: item.title, weekNumber: item.weekNumber });
    } else {
      const changes: string[] = [];
      if (prev.isMandatory !== item.isMandatory) changes.push(`mandatory: ${prev.isMandatory} -> ${item.isMandatory}`);
      if (prev.types !== item.types) changes.push(`types: [${prev.types}] -> [${item.types}]`);
      if (prev.minutes !== item.minutes) changes.push(`minutes: ${prev.minutes} -> ${item.minutes}`);
      if (changes.length > 0) modifiedRequirements.push({ id: item.id, title: item.title, changes });
    }
  }
  for (const [key, item] of oldMap.entries()) {
    if (!newMap.has(key)) {
      removedRequirements.push({ id: item.id, title: item.title, weekNumber: item.weekNumber });
    }
  }

  return {
    fromVersionNumber: fromV.versionNumber,
    toVersionNumber: toV.versionNumber,
    addedRequirements,
    removedRequirements,
    modifiedRequirements,
  };
}

export async function compareCourseVersions(
  fromVersionId: string,
  toVersionId: string,
): Promise<CourseVersionDiffReport> {
  const [fromV, toV, impactedLearnersCount] = await Promise.all([
    prisma.courseVersion.findUnique({
      where: { id: fromVersionId },
      include: {
        lessons: { include: { _count: { select: { progress: true } } } },
        assignments: { include: { _count: { select: { submissions: true } } } },
        projects: { include: { _count: { select: { submissions: true } } } },
      },
    }),
    prisma.courseVersion.findUnique({
      where: { id: toVersionId },
      include: {
        lessons: true,
        assignments: true,
        projects: true,
      },
    }),
    prisma.courseParticipant.count({
      where: { role: "LEARNER", status: "ACTIVE", courseVersionId: fromVersionId },
    }),
  ]);

  if (!fromV || !toV) throw new Error("Course versions not found");

  const lessonKey = (l: { blueprintRequirementId: string | null; title: string }) =>
    l.blueprintRequirementId ? `req:${l.blueprintRequirementId}:${l.title.toLowerCase()}` : `title:${l.title.toLowerCase()}`;

  const oldLessons = new Map(fromV.lessons.map((l) => [lessonKey(l), l]));
  const newLessons = new Map(toV.lessons.map((l) => [lessonKey(l), l]));

  const addedLessons: CourseVersionDiffReport["addedLessons"] = [];
  const removedLessons: CourseVersionDiffReport["removedLessons"] = [];
  const modifiedLessons: CourseVersionDiffReport["modifiedLessons"] = [];

  for (const [k, nl] of newLessons.entries()) {
    const ol = oldLessons.get(k);
    if (!ol) addedLessons.push({ id: nl.id, title: nl.title });
    else if (ol.textContent !== nl.textContent || ol.contentUrl !== nl.contentUrl || ol.videoPath !== nl.videoPath) {
      modifiedLessons.push({ id: nl.id, title: nl.title });
    }
  }
  for (const [k, ol] of oldLessons.entries()) {
    if (!newLessons.has(k)) {
      removedLessons.push({ id: ol.id, title: ol.title, impactedProgressCount: ol._count.progress });
    }
  }

  const oldAssign = new Map(fromV.assignments.map((a) => [a.title.toLowerCase(), a]));
  const newAssign = new Map(toV.assignments.map((a) => [a.title.toLowerCase(), a]));
  const addedAssignments = toV.assignments.filter((a) => !oldAssign.has(a.title.toLowerCase())).map((a) => ({ id: a.id, title: a.title }));
  const removedAssignments = fromV.assignments
    .filter((a) => !newAssign.has(a.title.toLowerCase()))
    .map((a) => ({ id: a.id, title: a.title, impactedSubmissionCount: a._count.submissions }));

  const oldProj = new Map(fromV.projects.map((p) => [p.title.toLowerCase(), p]));
  const newProj = new Map(toV.projects.map((p) => [p.title.toLowerCase(), p]));
  const addedProjects = toV.projects.filter((p) => !oldProj.has(p.title.toLowerCase())).map((p) => ({ id: p.id, title: p.title }));
  const removedProjects = fromV.projects
    .filter((p) => !newProj.has(p.title.toLowerCase()))
    .map((p) => ({ id: p.id, title: p.title, impactedSubmissionCount: p._count.submissions }));

  return {
    fromVersionId: fromV.id,
    toVersionId: toV.id,
    fromVersionNumber: fromV.versionNumber,
    toVersionNumber: toV.versionNumber,
    addedLessons,
    removedLessons,
    modifiedLessons,
    addedAssignments,
    removedAssignments,
    addedProjects,
    removedProjects,
    impactedLearnersCount,
  };
}
