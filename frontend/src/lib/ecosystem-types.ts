export type UnitContentType =
  | "INTRODUCTION"
  | "READING"
  | "VIDEO"
  | "LIVE_SESSION"
  | "DOUBT_SESSION"
  | "ASSIGNMENT"
  | "PRACTICAL_EXERCISE"
  | "PROJECT"
  | "EXTERNAL_RESOURCE";

export type CourseLifecycleStatus =
  | "BLUEPRINT_DRAFT"
  | "BLUEPRINT_PUBLISHED"
  | "MENTOR_ASSIGNED"
  | "MENTOR_ACCEPTED"
  | "CONTENT_IN_PROGRESS"
  | "SUBMITTED_FOR_REVIEW"
  | "CHANGES_REQUESTED"
  | "APPROVED"
  | "PUBLISHED"
  | "ARCHIVED";

export interface CompletionRulesConfig {
  requireAllMandatoryLessons: boolean;
  minVideoWatchPct: number;
  requireRequiredAssignmentsSubmitted: boolean;
  minAssignmentAveragePct: number;
  requireAllRequiredMilestonesAccepted: boolean;
  requireFinalProjectAccepted: boolean;
  minLiveAttendancePct: number;
}

export interface BlueprintProjectSpec {
  id?: string;
  problemDomain: string;
  objective: string;
  expectedSkills: string[];
  complexity: "FOUNDATIONAL" | "INTERMEDIATE" | "ADVANCED" | "CAPSTONE";
  estimatedHours: number;
  milestonesOutlineJson?: Array<{ title: string; deliverables: string[] }>;
  deliverables: string[];
  submissionRequirements: string[];
  evaluationDimensionsJson?: Array<{ name: string; weightPct: number; description: string }>;
  minAcceptanceConditions?: string | null;
}

export interface BlueprintRequirementNode {
  id?: string;
  order?: number;
  title: string;
  description?: string | null;
  learningObjective?: string | null;
  requiredContentTypes: UnitContentType[];
  expectedMinutes: number;
  isMandatory: boolean;
  prerequisiteRequirementId?: string | null;
  projectSpec?: BlueprintProjectSpec | null;
}

export interface BlueprintModuleNode {
  id?: string;
  order?: number;
  title: string;
  description?: string | null;
  requirements: BlueprintRequirementNode[];
}

export interface BlueprintWeekNode {
  id?: string;
  weekNumber: number;
  title: string;
  summary?: string | null;
  expectedHours?: number | null;
  modules: BlueprintModuleNode[];
}

export interface BlueprintVersionRow {
  id: string;
  versionNumber: number;
  status: string;
  isImmutable: boolean;
  metadataSnapshotJson: Record<string, unknown>;
  completionRulesJson: CompletionRulesConfig;
  publishedAt?: string | null;
  publishedBy?: { firstName: string; lastName: string } | null;
  weeks: BlueprintWeekNode[];
}

export interface CourseTemplateRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  durationWeeks: number;
  isSystem: boolean;
  structureJson: {
    weeks: Array<{
      weekNumber: number;
      title: string;
      summary: string;
      expectedHours: number;
      modules: Array<{
        title: string;
        description: string;
        units: BlueprintRequirementNode[];
      }>;
    }>;
    defaultCompletionRules?: CompletionRulesConfig;
  };
}

export interface RubricCriterionRow {
  id?: string;
  order?: number;
  name: string;
  description?: string | null;
  weightPct: number;
  maxScore: number;
  performanceLevels?: Array<{
    label: string;
    minScore: number;
    maxScore: number;
    description: string;
  }>;
  performanceLevelsJson?: Array<{
    label: string;
    minScore: number;
    maxScore: number;
    description: string;
  }>;
}

export interface EvaluationRubricRow {
  id: string;
  title: string;
  ownerType: string;
  passingScorePct: number;
  maxScore: number;
  criteria: RubricCriterionRow[];
}

export interface BlueprintComplianceItem {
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
  items: BlueprintComplianceItem[];
}

export interface CourseQaReport {
  canPublish: boolean;
  blockers: Array<{ severity: "BLOCKER" | "WARNING"; targetType: string; targetId: string; message: string }>;
  warnings: Array<{ severity: "BLOCKER" | "WARNING"; targetType: string; targetId: string; message: string }>;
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
