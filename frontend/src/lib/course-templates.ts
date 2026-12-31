import type {
  BlueprintProjectSpec,
  BlueprintRequirementNode,
  BlueprintWeekNode,
  CourseTemplateRow,
  UnitContentType,
} from "./ecosystem-types";

export const FEATURED_DURATION_WEEKS = [2, 4, 6, 8] as const;
export const ALL_PRESET_DURATIONS = [1, 2, 3, 4, 5, 6, 8] as const;

export interface WizardMilestoneItem {
  id: string;
  title: string;
  type: "VIDEO" | "READING" | "ASSIGNMENT" | "QUIZ" | "LIVE";
  duration: string;
  mentorNotes: string;
  expectedMinutes?: number;
  requiredContentTypes?: UnitContentType[];
  isMandatory?: boolean;
  projectSpec?: BlueprintProjectSpec | null;
}

export interface WizardWeekModule {
  id: string;
  title: string;
  summary: string;
  expectedHours?: number;
  items: WizardMilestoneItem[];
}

type PresetUnit = {
  title: string;
  objective: string;
  types: UnitContentType[];
  minutes: number;
  mandatory?: boolean;
  capstone?: boolean;
};

type PresetWeek = {
  title: string;
  summary: string;
  hours: number;
  moduleTitle: string;
  units: PresetUnit[];
};

function makeProjectSpec(weeks: number, title: string): BlueprintProjectSpec {
  return {
    problemDomain: "Applied Portfolio Capstone",
    objective: `Complete ${title} applying concepts mastered across the ${weeks}-week curriculum.`,
    expectedSkills: ["Research & planning", "Execution", "Quality verification", "Presentation"],
    complexity: weeks >= 6 ? "CAPSTONE" : weeks >= 3 ? "INTERMEDIATE" : "FOUNDATIONAL",
    estimatedHours: weeks >= 6 ? 7 : 4,
    deliverables: ["Problem & scope brief", "Working deliverable / artifact", "Verification & reflection"],
    submissionRequirements: ["Deliverable link or file upload", "Brief walkthrough summary"],
    milestonesOutlineJson: [
      { title: "Milestone 1: Proposal & Plan", deliverables: ["Brief & goals"] },
      { title: "Milestone 2: Core Build", deliverables: ["Initial implementation"] },
      { title: "Milestone 3: Final Delivery", deliverables: ["Verified submission"] },
    ],
    evaluationDimensionsJson: [
      { name: "Framing & Clarity", weightPct: 25, description: "Clear goals and scope" },
      { name: "Execution Quality", weightPct: 50, description: "Craft, correctness, and completeness" },
      { name: "Verification & Presentation", weightPct: 25, description: "Testing evidence and clear demo" },
    ],
    minAcceptanceConditions: "All required milestones accepted and weighted rubric score >= 60%.",
  };
}

function buildPreset(
  slug: string,
  name: string,
  durationWeeks: number,
  description: string,
  weeks: PresetWeek[],
): CourseTemplateRow {
  return {
    id: `preset-${slug}`,
    slug,
    name,
    description,
    durationWeeks,
    isSystem: true,
    structureJson: {
      weeks: weeks.map((w, wi) => ({
        weekNumber: wi + 1,
        title: w.title,
        summary: w.summary,
        expectedHours: w.hours,
        modules: [
          {
            title: w.moduleTitle,
            description: w.summary,
            units: w.units.map((u) => ({
              title: u.title,
              description: u.objective,
              learningObjective: u.objective,
              requiredContentTypes: u.types,
              expectedMinutes: u.minutes,
              isMandatory: u.mandatory ?? true,
              ...(u.capstone ? { projectSpec: makeProjectSpec(durationWeeks, u.title) } : {}),
            })),
          },
        ],
      })),
    },
  };
}

const WEEK_ORIENTATION: PresetWeek = {
  title: "Week 1: Orientation & Domain Foundations",
  summary: "Workspace setup, goals, core readings, instructor walkthrough video, and kickoff.",
  hours: 6,
  moduleTitle: "Orientation & Core Principles",
  units: [
    { title: "Course Orientation & Setup", objective: "Prepare workspace and review completion rules.", types: ["INTRODUCTION"], minutes: 20 },
    { title: "Core Foundations Reading & Video", objective: "Understand primary domain mental models.", types: ["READING", "VIDEO"], minutes: 90 },
    { title: "Live Cohort Kickoff Q&A", objective: "Unblock early setup and clarify roadmap.", types: ["LIVE_SESSION"], minutes: 45, mandatory: false },
  ],
};

const WEEK_CORE_PRACTICE = (weekNum: number): PresetWeek => ({
  title: `Week ${weekNum}: Core Workflows & Guided Practice`,
  summary: "Deepen fluency on essential methods and pass your first applied exercise.",
  hours: 6,
  moduleTitle: "Core Workflow Execution",
  units: [
    { title: "Core Techniques Walkthrough", objective: "Execute standard workflows cleanly.", types: ["READING", "VIDEO"], minutes: 90 },
    { title: `Week ${weekNum} Applied Assignment`, objective: "Submit a working hands-on exercise.", types: ["ASSIGNMENT"], minutes: 120 },
  ],
});

const WEEK_DOUBT_CLINIC = (weekNum: number, label = "Intermediate Patterns"): PresetWeek => ({
  title: `Week ${weekNum}: ${label} & Live Clinic`,
  summary: `Apply ${label.toLowerCase()} in realistic scenarios and resolve questions live.`,
  hours: 7,
  moduleTitle: `${label} Practice`,
  units: [
    { title: `${label} Guide & Demo`, objective: `Combine concepts cleanly under practical constraints.`, types: ["READING", "VIDEO"], minutes: 90 },
    { title: `Week ${weekNum} Live Doubt Clinic`, objective: "Interactive mentor critique and debugging.", types: ["DOUBT_SESSION"], minutes: 60, mandatory: false },
  ],
});

const WEEK_ADVANCED_BUILD = (weekNum: number, label = "Intermediate Systems"): PresetWeek => ({
  title: `Week ${weekNum}: ${label} & Graded Build`,
  summary: `Advance into ${label.toLowerCase()} with a graded checkpoint build.`,
  hours: 8,
  moduleTitle: `${label} & Assessment`,
  units: [
    { title: `${label} Deep Dive`, objective: "Design and verify multi-part workflows.", types: ["READING", "VIDEO"], minutes: 100 },
    { title: `Week ${weekNum} Graded Checkpoint`, objective: "Deliver a tested multi-step build.", types: ["ASSIGNMENT"], minutes: 120 },
  ],
});

const WEEK_INDUSTRY_WORKSHOP = (weekNum: number, label = "Production Standards"): PresetWeek => ({
  title: `Week ${weekNum}: ${label} & Live Workshop`,
  summary: "Benchmark quality against real-world standards and prepare capstone scope.",
  hours: 8,
  moduleTitle: `${label} & Discovery`,
  units: [
    { title: `${label} & Case Studies`, objective: "Evaluate artifacts against quality benchmarks.", types: ["READING", "VIDEO"], minutes: 90 },
    { title: `Week ${weekNum} Live Scoping Workshop`, objective: "Lock capstone brief and review milestones.", types: ["LIVE_SESSION"], minutes: 60, mandatory: false },
  ],
});

const WEEK_CAPSTONE = (weekNum: number, durationWeeks: number): PresetWeek => ({
  title: `Week ${weekNum}: Final Capstone Project & Evaluation`,
  summary: "Deliver, verify, and present your evaluated end-to-end capstone project.",
  hours: durationWeeks >= 6 ? 10 : 8,
  moduleTitle: "Capstone Delivery & Rubric Review",
  units: [
    {
      title: `${durationWeeks}-Week Capstone Project`,
      objective: "Demonstrate end-to-end mastery through a milestone-tracked project.",
      types: ["PROJECT"],
      minutes: durationWeeks >= 6 ? 420 : 240,
      capstone: true,
    },
  ],
});

/** Client-side fallback presets mirroring the backend system templates so selection never disappears. */
export const BUILTIN_TEMPLATE_PRESETS: CourseTemplateRow[] = [
  buildPreset(
    "one-week-sprint",
    "One-Week Skill Sprint",
    1,
    "Focused 1-week crash course combining structured readings, core videos, live Q&A, and a capstone mini-project.",
    [
      {
        ...WEEK_ORIENTATION,
        title: "Week 1: Core Mastery & Capstone Sprint",
        summary: "Orientation, core reading + video, practical exercise, and mini-capstone.",
        units: [
          ...WEEK_ORIENTATION.units.slice(0, 2),
          { title: "Guided Practice Exercise", objective: "Validate hands-on technique.", types: ["ASSIGNMENT"], minutes: 60 },
          { title: "1-Week Sprint Capstone Project", objective: "Deliver a focused applied artifact.", types: ["PROJECT"], minutes: 165, capstone: true },
        ],
      },
    ],
  ),
  buildPreset(
    "two-week-intensive",
    "Two-Week Intensive Program",
    2,
    "Rapid, focused 2-week program moving from foundations and live clinic into a practical evaluated project.",
    [WEEK_ORIENTATION, WEEK_CAPSTONE(2, 2)],
  ),
  buildPreset(
    "three-week-applied",
    "Three-Week Applied Program",
    3,
    "Balanced 3-week track moving from foundations to intermediate practice, live review, and a capstone.",
    [WEEK_ORIENTATION, WEEK_CORE_PRACTICE(2), WEEK_CAPSTONE(3, 3)],
  ),
  buildPreset(
    "four-week-specialization",
    "Four-Week Structured Specialization",
    4,
    "Complete 4-week specialization featuring weekly readings, videos, graded exercises, doubt sessions, and final capstone.",
    [WEEK_ORIENTATION, WEEK_CORE_PRACTICE(2), WEEK_DOUBT_CLINIC(3), WEEK_CAPSTONE(4, 4)],
  ),
  buildPreset(
    "five-week-mastery",
    "Five-Week Applied Mastery Program",
    5,
    "Extended 5-week pathway covering foundations, intermediate builds, advanced patterns, industry clinic, and capstone.",
    [WEEK_ORIENTATION, WEEK_CORE_PRACTICE(2), WEEK_DOUBT_CLINIC(3), WEEK_ADVANCED_BUILD(4, "Advanced Implementation"), WEEK_CAPSTONE(5, 5)],
  ),
  buildPreset(
    "six-week-comprehensive",
    "Six-Week Comprehensive Program",
    6,
    "Deep mastery and portfolio program from foundations through industry-grade execution and capstone evaluation.",
    [
      WEEK_ORIENTATION,
      WEEK_CORE_PRACTICE(2),
      WEEK_DOUBT_CLINIC(3),
      WEEK_ADVANCED_BUILD(4, "Advanced Implementation"),
      WEEK_INDUSTRY_WORKSHOP(5),
      WEEK_CAPSTONE(6, 6),
    ],
  ),
  buildPreset(
    "eight-week-mastery",
    "Eight-Week Mastery & Capstone Program",
    8,
    "Flagship 8-week curriculum progressing from fundamentals to advanced systems, live sprints, and a portfolio capstone.",
    [
      WEEK_ORIENTATION,
      WEEK_CORE_PRACTICE(2),
      WEEK_DOUBT_CLINIC(3, "Applied Patterns"),
      WEEK_ADVANCED_BUILD(4, "Intermediate Systems"),
      WEEK_DOUBT_CLINIC(5, "Advanced Techniques"),
      WEEK_ADVANCED_BUILD(6, "Production Workflows"),
      WEEK_INDUSTRY_WORKSHOP(7, "Capstone Planning & Sprint"),
      WEEK_CAPSTONE(8, 8),
    ],
  ),
];

/** Merges DB-backed templates with built-in fallback presets, preferring live database records. */
export function mergeCourseTemplates(apiTemplates: CourseTemplateRow[]): CourseTemplateRow[] {
  const bySlug = new Map<string, CourseTemplateRow>();
  for (const tpl of apiTemplates) {
    bySlug.set(tpl.slug, tpl);
  }
  const merged = [...apiTemplates];
  for (const preset of BUILTIN_TEMPLATE_PRESETS) {
    const hasSameDurationSystem = merged.some((t) => t.isSystem && t.durationWeeks === preset.durationWeeks);
    if (!bySlug.has(preset.slug) && !hasSameDurationSystem) {
      merged.push(preset);
    }
  }
  return merged.sort((a, b) => Number(b.isSystem) - Number(a.isSystem) || a.durationWeeks - b.durationWeeks);
}

/** Picks the primary template matching a week duration (system template preferred). */
export function findTemplateForWeeks(templates: CourseTemplateRow[], weeks: number): CourseTemplateRow | undefined {
  return (
    templates.find((t) => t.isSystem && t.durationWeeks === weeks) ??
    templates.find((t) => t.durationWeeks === weeks)
  );
}

function unitToWizardType(types: UnitContentType[]): WizardMilestoneItem["type"] {
  if (types.includes("PROJECT") || types.includes("ASSIGNMENT") || types.includes("PRACTICAL_EXERCISE")) {
    return "ASSIGNMENT";
  }
  if (types.includes("LIVE_SESSION") || types.includes("DOUBT_SESSION")) return "LIVE";
  if (types.includes("VIDEO") && !types.includes("READING")) return "VIDEO";
  return "READING";
}

function wizardTypeToUnitTypes(item: WizardMilestoneItem): UnitContentType[] {
  if (item.requiredContentTypes?.length) return item.requiredContentTypes;
  if (item.type === "VIDEO") return ["VIDEO"];
  if (item.type === "LIVE") return ["LIVE_SESSION"];
  if (item.type === "QUIZ") return ["ASSIGNMENT"];
  if (item.type === "ASSIGNMENT") {
    return item.title.toLowerCase().includes("capstone") || item.title.toLowerCase().includes("project")
      ? ["PROJECT"]
      : ["ASSIGNMENT"];
  }
  return ["READING"];
}

/** Converts a CourseTemplateRow skeleton into editable Course Builder weekly modules. */
export function templateToWizardModules(tpl: CourseTemplateRow): WizardWeekModule[] {
  const stamp = Date.now();
  return (tpl.structureJson?.weeks ?? []).map((w, wi) => ({
    id: `tpl-${tpl.slug}-w-${wi + 1}-${stamp}`,
    title: w.title.replace(/^week\s*\d+\s*:\s*/i, "").trim() || w.title,
    summary: w.summary ?? "",
    expectedHours: w.expectedHours ?? 6,
    items: (w.modules ?? []).flatMap((m) =>
      (m.units ?? []).map((u, ui) => {
        const types = u.requiredContentTypes ?? ["READING"];
        return {
          id: `tpl-${tpl.slug}-u-${wi + 1}-${ui + 1}-${Math.random().toString(36).slice(2, 6)}`,
          title: u.title,
          type: unitToWizardType(types),
          duration: u.expectedMinutes ? `${u.expectedMinutes} min` : "30 min",
          mentorNotes: u.learningObjective || u.description || `Author ${types.join(" + ").toLowerCase()} material`,
          expectedMinutes: u.expectedMinutes ?? 30,
          requiredContentTypes: types,
          isMandatory: u.isMandatory ?? true,
          projectSpec: u.projectSpec ?? null,
        };
      }),
    ),
  }));
}

/** Converts editable wizard weeks back into strict BlueprintWeekNode[] for /admin/courses/:id/blueprint. */
export function wizardModulesToBlueprintWeeks(
  modules: WizardWeekModule[],
  defaultSkills: string[] = [],
): BlueprintWeekNode[] {
  return modules.map((w, wi) => ({
    weekNumber: wi + 1,
    title: w.title.trim() || `Week ${wi + 1}`,
    summary: w.summary?.trim() || null,
    expectedHours: w.expectedHours ?? 6,
    modules: [
      {
        title: `Week ${wi + 1} Curriculum`,
        description: w.summary?.trim() || null,
        requirements: (w.items.length
          ? w.items
          : [
              {
                id: `fallback-${wi + 1}`,
                title: `${w.title.trim() || `Week ${wi + 1}`} Lesson`,
                type: "READING" as const,
                duration: "30 min",
                mentorNotes: "Mentor adds lesson guidance and study notes.",
              },
            ]
        ).map((item): BlueprintRequirementNode => {
          const types = wizardTypeToUnitTypes(item);
          const minsMatch = item.duration?.match(/(\d+)/);
          const expectedMinutes = item.expectedMinutes ?? (minsMatch ? Math.max(5, Number(minsMatch[1])) : 30);
          const isProject = types.includes("PROJECT");
          const rawSpec = item.projectSpec as
            | (BlueprintProjectSpec & {
                milestonesOutline?: Array<{ title: string; deliverables: string[] }>;
                evaluationDimensions?: Array<{ name: string; weightPct: number; description: string }>;
              })
            | null
            | undefined;
          return {
            title: item.title.trim() || "Untitled lesson",
            description: item.mentorNotes?.trim() || null,
            learningObjective: item.mentorNotes?.trim() || null,
            requiredContentTypes: types,
            expectedMinutes,
            isMandatory: item.isMandatory ?? true,
            projectSpec: isProject
              ? {
                  problemDomain: rawSpec?.problemDomain ?? "Applied Domain Project",
                  objective: rawSpec?.objective ?? (item.mentorNotes?.trim() || `Complete ${item.title}`),
                  expectedSkills: rawSpec?.expectedSkills ?? defaultSkills,
                  complexity: rawSpec?.complexity ?? "CAPSTONE",
                  estimatedHours: rawSpec?.estimatedHours ?? Math.max(2, Math.round(expectedMinutes / 60)),
                  deliverables: rawSpec?.deliverables ?? ["Project artifact", "Summary documentation"],
                  submissionRequirements: rawSpec?.submissionRequirements ?? ["Deliverable link or upload"],
                  milestonesOutlineJson: rawSpec?.milestonesOutlineJson ?? rawSpec?.milestonesOutline ?? [],
                  evaluationDimensionsJson: rawSpec?.evaluationDimensionsJson ?? rawSpec?.evaluationDimensions ?? [],
                  minAcceptanceConditions: rawSpec?.minAcceptanceConditions ?? null,
                }
              : null,
          };
        }),
      },
    ],
  }));
}
