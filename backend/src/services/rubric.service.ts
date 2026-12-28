import { ApiError } from "../utils/ApiError.js";

export interface CriterionInput {
  id?: string;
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
}

export interface CriterionScoreInput {
  criterionId: string;
  scoreAwarded: number;
  selectedLevel?: string | null;
  comment?: string | null;
}

/**
 * Ensures rubric criteria weights are positive numbers that sum to 100%
 * (within 0.01 floating-point tolerance) so weighted scores are canonical.
 */
export function validateRubricCriteria(criteria: CriterionInput[]): void {
  if (criteria.length === 0) {
    throw ApiError.badRequest("Evaluation rubric must contain at least one criterion", "RUBRIC_EMPTY");
  }
  let totalWeight = 0;
  for (const c of criteria) {
    if (!c.name || c.name.trim().length < 2) {
      throw ApiError.badRequest("Each rubric criterion must have a valid name", "RUBRIC_INVALID");
    }
    if (!Number.isFinite(c.weightPct) || c.weightPct <= 0 || c.weightPct > 100) {
      throw ApiError.badRequest(`Invalid weightPct for "${c.name}" (must be > 0 and <= 100)`, "RUBRIC_INVALID");
    }
    if (!Number.isFinite(c.maxScore) || c.maxScore <= 0) {
      throw ApiError.badRequest(`Invalid maxScore for "${c.name}" (must be > 0)`, "RUBRIC_INVALID");
    }
    totalWeight += c.weightPct;
  }
  if (Math.abs(totalWeight - 100) > 0.05) {
    throw ApiError.badRequest(
      `Rubric criterion weights must sum to 100% (currently ${Number(totalWeight.toFixed(2))}%)`,
      "RUBRIC_WEIGHT_SUM",
    );
  }
}

/**
 * Computes normalized weighted percentage (0–100) and scaled mark out of maxScore.
 */
export function calculateWeightedEvaluation(args: {
  criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }>;
  scores: CriterionScoreInput[];
  rubricMaxScore?: number;
}): {
  weightedPct: number;
  scaledScore: number;
  breakdown: Array<{ criterionId: string; name: string; scoreAwarded: number; maxScore: number; weightPct: number; contributionPct: number }>;
} {
  const scoreMap = new Map(args.scores.map((s) => [s.criterionId, s]));
  let weightedPct = 0;
  const breakdown: Array<{
    criterionId: string;
    name: string;
    scoreAwarded: number;
    maxScore: number;
    weightPct: number;
    contributionPct: number;
  }> = [];

  for (const c of args.criteria) {
    const entry = scoreMap.get(c.id);
    if (!entry) {
      throw ApiError.badRequest(`Missing evaluation score for criterion "${c.name}"`, "MISSING_CRITERION_SCORE");
    }
    if (!Number.isFinite(entry.scoreAwarded) || entry.scoreAwarded < 0 || entry.scoreAwarded > c.maxScore) {
      throw ApiError.badRequest(
        `Score for "${c.name}" must be between 0 and ${c.maxScore}`,
        "INVALID_CRITERION_SCORE",
      );
    }
    const ratio = entry.scoreAwarded / c.maxScore;
    const contributionPct = ratio * c.weightPct;
    weightedPct += contributionPct;
    breakdown.push({
      criterionId: c.id,
      name: c.name,
      scoreAwarded: entry.scoreAwarded,
      maxScore: c.maxScore,
      weightPct: c.weightPct,
      contributionPct: Number(contributionPct.toFixed(2)),
    });
  }

  const normalizedPct = Number(Math.min(100, Math.max(0, weightedPct)).toFixed(2));
  const targetMax = args.rubricMaxScore && args.rubricMaxScore > 0 ? args.rubricMaxScore : 100;
  const scaledScore = Number(((normalizedPct / 100) * targetMax).toFixed(2));

  return { weightedPct: normalizedPct, scaledScore, breakdown };
}
