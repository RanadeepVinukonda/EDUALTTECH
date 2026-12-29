"use client";

import { useCallback, useEffect, useState } from "react";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { notifyError, notifySuccess } from "@/lib/notify";
import type {
  BlueprintVersionRow,
  BlueprintWeekNode,
  CompletionRulesConfig,
  CourseTemplateRow,
  UnitContentType,
} from "@/lib/ecosystem-types";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import Add from "@mui/icons-material/Add";
import Delete from "@mui/icons-material/Delete";
import ContentCopy from "@mui/icons-material/ContentCopy";
import ArrowUpward from "@mui/icons-material/ArrowUpward";
import ArrowDownward from "@mui/icons-material/ArrowDownward";
import PublishIcon from "@mui/icons-material/Publish";
import RestoreIcon from "@mui/icons-material/Restore";
import CompareArrows from "@mui/icons-material/CompareArrows";
import PersonAddAlt1 from "@mui/icons-material/PersonAddAlt1";
import WarningAmber from "@mui/icons-material/WarningAmber";
import {
  BUILTIN_TEMPLATE_PRESETS,
  FEATURED_DURATION_WEEKS,
  mergeCourseTemplates,
  templateToWizardModules,
  wizardModulesToBlueprintWeeks,
} from "@/lib/course-templates";

const CONTENT_TYPES: { key: UnitContentType; label: string }[] = [
  { key: "INTRODUCTION", label: "Introduction" },
  { key: "READING", label: "Reading" },
  { key: "VIDEO", label: "Video" },
  { key: "LIVE_SESSION", label: "Live Session" },
  { key: "DOUBT_SESSION", label: "Doubt Session" },
  { key: "ASSIGNMENT", label: "Assignment" },
  { key: "PRACTICAL_EXERCISE", label: "Practical Exercise" },
  { key: "PROJECT", label: "Project" },
  { key: "EXTERNAL_RESOURCE", label: "Resource" },
];

const DEFAULT_RULES: CompletionRulesConfig = {
  requireAllMandatoryLessons: true,
  minVideoWatchPct: 80,
  requireRequiredAssignmentsSubmitted: true,
  minAssignmentAveragePct: 60,
  requireAllRequiredMilestonesAccepted: true,
  requireFinalProjectAccepted: true,
  minLiveAttendancePct: 0,
};

interface BlueprintResponse {
  course: {
    id: string;
    title: string;
    lifecycleStatus: string;
    learningOutcomes: string[];
    skillsGained: string[];
    prerequisites: string[];
    targetAudience: string[];
    recommendedTools: string[];
    expectedWeeklyHours: number | null;
    durationHours: number | null;
    careerRelevance: string | null;
    participants: Array<{
      id: string;
      userId: string;
      mentorOfferStatus: string | null;
      user: { id: string; firstName: string; lastName: string; email: string };
    }>;
  };
  blueprint: {
    id: string;
    templateId: string | null;
    versions: BlueprintVersionRow[];
  } | null;
  metrics: {
    totalWeeks: number;
    totalModules: number;
    totalLessons: number;
    learningHours: number;
    readingCount: number;
    videoCount: number;
    assignmentCount: number;
    projectCount: number;
    liveSessionCount: number;
    warnings: string[];
  } | null;
}

export default function AdminBlueprintStudio({ courseId }: { courseId: string }) {
  const [data, setData] = useState<BlueprintResponse | null>(null);
  const [templates, setTemplates] = useState<CourseTemplateRow[]>(BUILTIN_TEMPLATE_PRESETS);
  const [durationFilter, setDurationFilter] = useState<number | "ALL">("ALL");
  const [users, setUsers] = useState<Array<{ id: string; firstName: string; lastName: string; email: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [weeks, setWeeks] = useState<BlueprintWeekNode[]>([]);
  const [rules, setRules] = useState<CompletionRulesConfig>(DEFAULT_RULES);
  const [outcomesText, setOutcomesText] = useState("");
  const [skillsText, setSkillsText] = useState("");
  const [prereqText, setPrereqText] = useState("");
  const [toolsText, setToolsText] = useState("");
  const [weeklyHours, setWeeklyHours] = useState<number>(6);
  const [careerRel, setCareerRel] = useState("");

  const [assignMentorId, setAssignMentorId] = useState("");
  const [autoAcceptMentor, setAutoAcceptMentor] = useState(false);
  const [tplName, setTplName] = useState("");

  const [compareFrom, setCompareFrom] = useState("");
  const [compareTo, setCompareTo] = useState("");
  const [diffResult, setDiffResult] = useState<{
    fromVersionNumber: number;
    toVersionNumber: number;
    addedRequirements: Array<{ title: string; weekNumber: number }>;
    removedRequirements: Array<{ title: string; weekNumber: number }>;
    modifiedRequirements: Array<{ title: string; changes: string[] }>;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setError(null);
    try {
      const [bpRes, tplRes, userRes] = await Promise.all([
        apiGet<BlueprintResponse>(`/admin/courses/${courseId}/blueprint`),
        apiGet<{ templates: CourseTemplateRow[] }>("/admin/course-templates"),
        apiGet<{ users: Array<{ id: string; firstName: string; lastName: string; email: string }> }>("/admin/users?limit=100"),
      ]);
      setData(bpRes);
      setTemplates(mergeCourseTemplates(tplRes.templates ?? []));
      setUsers(userRes.users);

      const active = bpRes.blueprint?.versions[0];
      setWeeks(
        active?.weeks.length
          ? active.weeks
          : [
              {
                weekNumber: 1,
                title: "Week 1: Foundations",
                summary: "Core introduction and guided fundamentals.",
                expectedHours: 6,
                modules: [
                  {
                    title: "Module 1: Orientation & Basics",
                    description: "",
                    requirements: [
                      {
                        title: "Course Orientation",
                        description: "",
                        learningObjective: "Understand course outcomes and setup.",
                        requiredContentTypes: ["INTRODUCTION"],
                        expectedMinutes: 20,
                        isMandatory: true,
                      },
                    ],
                  },
                ],
              },
            ],
      );
      setRules({ ...DEFAULT_RULES, ...(active?.completionRulesJson ?? {}) });
      setOutcomesText(bpRes.course.learningOutcomes.join("\n"));
      setSkillsText(bpRes.course.skillsGained.join(", "));
      setPrereqText(bpRes.course.prerequisites.join("\n"));
      setToolsText(bpRes.course.recommendedTools.join(", "));
      setWeeklyHours(bpRes.course.expectedWeeklyHours ?? 6);
      setCareerRel(bpRes.course.careerRelevance ?? "");
      if (bpRes.blueprint && bpRes.blueprint.versions.length >= 2) {
        setCompareFrom(bpRes.blueprint.versions[1]!.id);
        setCompareTo(bpRes.blueprint.versions[0]!.id);
      }
    } catch (e) {
      setError(describeError(e, "Failed to load Blueprint Studio."));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const splitLines = (s: string) => s.split("\n").map((x) => x.trim()).filter(Boolean);
  const splitComma = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

  async function saveDraft() {
    setSaving(true);
    try {
      await apiPut(`/admin/courses/${courseId}/blueprint`, {
        metadata: {
          learningOutcomes: splitLines(outcomesText),
          skillsGained: splitComma(skillsText),
          prerequisites: splitLines(prereqText),
          recommendedTools: splitComma(toolsText),
          expectedWeeklyHours: weeklyHours,
          careerRelevance: careerRel || null,
        },
        completionRules: rules,
        weeks: weeks.map((w, wi) => ({
          weekNumber: wi + 1,
          title: w.title.trim() || `Week ${wi + 1}`,
          summary: w.summary ?? null,
          expectedHours: w.expectedHours ?? null,
          modules: w.modules.map((m) => ({
            title: m.title.trim() || "Untitled module",
            description: m.description ?? null,
            requirements: m.requirements.map((r) => ({
              title: r.title.trim() || "Untitled unit",
              description: r.description ?? null,
              learningObjective: r.learningObjective ?? null,
              requiredContentTypes: r.requiredContentTypes.length ? r.requiredContentTypes : ["READING"],
              expectedMinutes: Number(r.expectedMinutes) || 30,
              isMandatory: Boolean(r.isMandatory),
              projectSpec: r.requiredContentTypes.includes("PROJECT")
                ? (r.projectSpec ?? {
                    problemDomain: "Applied Domain",
                    objective: `Complete ${r.title}`,
                    expectedSkills: splitComma(skillsText),
                    complexity: "CAPSTONE",
                    estimatedHours: 6,
                    deliverables: ["Project artifact", "Documentation"],
                    submissionRequirements: ["Deliverable URL or upload"],
                  })
                : null,
            })),
          })),
        })),
      });
      notifySuccess("Blueprint draft saved.");
      await loadAll();
    } catch (e) {
      notifyError(describeError(e, "Could not save blueprint."));
    } finally {
      setSaving(false);
    }
  }

  async function applyTemplate(tpl: CourseTemplateRow) {
    if (tpl.id.startsWith("preset-")) {
      setWeeks(wizardModulesToBlueprintWeeks(templateToWizardModules(tpl), splitComma(skillsText)));
      notifySuccess(`Loaded "${tpl.name}" (${tpl.durationWeeks}w) into draft — click Save draft to persist.`);
      return;
    }
    setSaving(true);
    try {
      await apiPost(`/admin/courses/${courseId}/blueprint/apply-template`, { templateId: tpl.id });
      notifySuccess(`Applied "${tpl.name}" (${tpl.durationWeeks}w) to blueprint draft.`);
      await loadAll();
    } catch (e) {
      notifyError(describeError(e, "Could not apply template."));
    } finally {
      setSaving(false);
    }
  }

  async function publishBlueprint() {
    setSaving(true);
    try {
      await saveDraft();
      await apiPost(`/admin/courses/${courseId}/blueprint/publish`, {});
      notifySuccess("Blueprint version locked & published! Ready to assign a mentor.");
      await loadAll();
    } catch (e) {
      notifyError(describeError(e, "Could not publish blueprint."));
    } finally {
      setSaving(false);
    }
  }

  async function assignMentor() {
    if (!assignMentorId) return notifyError("Select a mentor first.");
    setSaving(true);
    try {
      await apiPost(`/admin/courses/${courseId}/assign-mentor`, {
        userId: assignMentorId,
        autoAccept: autoAcceptMentor,
      });
      notifySuccess(autoAcceptMentor ? "Mentor assigned and activated." : "Mentor invitation sent.");
      setAssignMentorId("");
      await loadAll();
    } catch (e) {
      notifyError(describeError(e, "Could not assign mentor."));
    } finally {
      setSaving(false);
    }
  }

  async function saveAsTemplate() {
    if (tplName.trim().length < 3) return notifyError("Enter a template name.");
    setSaving(true);
    try {
      await apiPost("/admin/course-templates", {
        name: tplName.trim(),
        description: `Reusable ${weeks.length}-week template cloned from ${data?.course.title ?? "course"}`,
        durationWeeks: weeks.length,
        weeks,
        defaultCompletionRules: rules,
      });
      notifySuccess("Saved as reusable template.");
      setTplName("");
      await loadAll();
    } catch (e) {
      notifyError(describeError(e, "Could not save template."));
    } finally {
      setSaving(false);
    }
  }

  async function compareVersions() {
    if (!compareFrom || !compareTo) return;
    try {
      const res = await apiGet<{ diff: typeof diffResult }>(
        `/admin/courses/${courseId}/blueprint/compare?from=${compareFrom}&to=${compareTo}`,
      );
      setDiffResult(res.diff);
    } catch (e) {
      notifyError(describeError(e, "Could not compare versions."));
    }
  }

  async function revertVersion(versionId: string) {
    setSaving(true);
    try {
      await apiPost(`/admin/courses/${courseId}/blueprint/revert`, { versionId });
      notifySuccess("Reverted target blueprint into a new editable draft.");
      await loadAll();
    } catch (e) {
      notifyError(describeError(e, "Could not revert version."));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner label="Loading Blueprint Studio…" />;
  if (error || !data) return <ErrorState message={error ?? "Blueprint unavailable"} onRetry={() => void loadAll()} />;

  const metrics = data.metrics;
  const versions = data.blueprint?.versions ?? [];

  return (
    <div className="space-y-6">
      {/* Header & Lifecycle Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-ink-900">Blueprint & Curriculum Governance</h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
              {data.course.lifecycleStatus.replace(/_/g, " ")}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Design immutable program architecture, define mandatory units & capstone specs, and govern mentor assignment.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" loading={saving} onClick={() => void saveDraft()}>
            Save draft
          </Button>
          <Button type="button" size="sm" loading={saving} onClick={() => void publishBlueprint()} className="gap-1">
            <PublishIcon fontSize="inherit" /> Publish blueprint
          </Button>
        </div>
      </div>

      {/* Template Library Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-ink-900">1. Duration & Curriculum Templates</h3>
            <p className="text-xs text-slate-500">
              Start from a 2-week, 4-week, 6-week, 8-week, or custom template. All nodes remain fully editable.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              placeholder="Save current as template…"
              aria-label="New template name"
              className="w-48 text-xs"
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => void saveAsTemplate()} disabled={saving}>
              Save template
            </Button>
          </div>
        </div>

        {/* Duration Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDurationFilter("ALL")}
            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              durationFilter === "ALL"
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-400"
            }`}
          >
            All ({templates.length})
          </button>
          {FEATURED_DURATION_WEEKS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setDurationFilter(w)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                durationFilter === w
                  ? "border-brand-600 bg-brand-600 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:border-brand-400"
              }`}
            >
              {w} Weeks
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates
            .filter((tpl) => durationFilter === "ALL" || tpl.durationWeeks === durationFilter)
            .map((tpl) => (
            <div key={tpl.id} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sm text-ink-900">{tpl.name}</span>
                  <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-700 ring-1 ring-slate-200">
                    {tpl.durationWeeks} {tpl.durationWeeks === 1 ? "week" : "weeks"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{tpl.description}</p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={() => void applyTemplate(tpl)} disabled={saving}>
                  Use template
                </Button>
                {!tpl.isSystem && (
                  <button
                    type="button"
                    aria-label="Delete custom template"
                    className="text-xs text-slate-400 hover:text-red-600"
                    onClick={() => void apiDelete(`/admin/course-templates/${tpl.id}`).then(loadAll)}
                  >
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Course Outcomes & Configurable Completion Rules */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">2. Program Outcomes, Skills & Prerequisites</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Learning outcomes (one per line)</label>
              <textarea
                rows={4}
                value={outcomesText}
                onChange={(e) => setOutcomesText(e.target.value)}
                placeholder="Design accessible UI flows&#10;Deliver verified capstone projects"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Prerequisites (one per line)</label>
              <textarea
                rows={4}
                value={prereqText}
                onChange={(e) => setPrereqText(e.target.value)}
                placeholder="Basic computer literacy"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">Skills gained (comma-separated)</label>
              <Input value={skillsText} onChange={(e) => setSkillsText(e.target.value)} placeholder="Figma, Wireframing, Design Systems" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Weekly hours</label>
              <Input type="number" min={1} max={60} value={weeklyHours} onChange={(e) => setWeeklyHours(Number(e.target.value) || 6)} />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Recommended tools</label>
              <Input value={toolsText} onChange={(e) => setToolsText(e.target.value)} placeholder="VS Code, Git, Browser DevTools" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Career relevance</label>
              <Input value={careerRel} onChange={(e) => setCareerRel(e.target.value)} placeholder="Prepares for entry-level roles" />
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">3. Configurable Completion & Certificate Rules</h3>
          <p className="text-xs text-slate-500">Certificate eligibility is computed strictly from these persisted thresholds.</p>
          <div className="grid gap-2.5 text-xs sm:grid-cols-2">
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
              <input
                type="checkbox"
                checked={rules.requireAllMandatoryLessons}
                onChange={(e) => setRules((r) => ({ ...r, requireAllMandatoryLessons: e.target.checked }))}
              />
              <span>Require all mandatory lessons</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
              <input
                type="checkbox"
                checked={rules.requireRequiredAssignmentsSubmitted}
                onChange={(e) => setRules((r) => ({ ...r, requireRequiredAssignmentsSubmitted: e.target.checked }))}
              />
              <span>Require all assignments submitted</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
              <input
                type="checkbox"
                checked={rules.requireAllRequiredMilestonesAccepted}
                onChange={(e) => setRules((r) => ({ ...r, requireAllRequiredMilestonesAccepted: e.target.checked }))}
              />
              <span>Require project milestones accepted</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 p-2.5">
              <input
                type="checkbox"
                checked={rules.requireFinalProjectAccepted}
                onChange={(e) => setRules((r) => ({ ...r, requireFinalProjectAccepted: e.target.checked }))}
              />
              <span>Require final capstone accepted</span>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Min video watch %</label>
              <Input type="number" min={0} max={100} value={rules.minVideoWatchPct} onChange={(e) => setRules((r) => ({ ...r, minVideoWatchPct: Number(e.target.value) || 0 }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Min assignment avg %</label>
              <Input type="number" min={0} max={100} value={rules.minAssignmentAveragePct} onChange={(e) => setRules((r) => ({ ...r, minAssignmentAveragePct: Number(e.target.value) || 0 }))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Min live attendance %</label>
              <Input type="number" min={0} max={100} value={rules.minLiveAttendancePct} onChange={(e) => setRules((r) => ({ ...r, minLiveAttendancePct: Number(e.target.value) || 0 }))} />
            </div>
          </div>
        </section>
      </div>

      {/* Hierarchical Visual Curriculum Builder */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink-900">4. Hierarchical Curriculum Builder (Weeks → Modules → Units)</h3>
            <p className="text-xs text-slate-500">Define multiple content requirements per unit, mark mandatory items, and configure capstone project blueprints.</p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="gap-1"
            onClick={() =>
              setWeeks((ws) => [
                ...ws,
                {
                  weekNumber: ws.length + 1,
                  title: `Week ${ws.length + 1}`,
                  summary: "",
                  expectedHours: 6,
                  modules: [{ title: "Module 1", description: "", requirements: [] }],
                },
              ])
            }
          >
            <Add fontSize="inherit" /> Add week
          </Button>
        </div>

        <div className="space-y-4">
          {weeks.map((week, wi) => (
            <div key={wi} className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-ink-900 px-2 py-1 text-xs font-semibold text-white">Week {wi + 1}</span>
                <Input
                  value={week.title}
                  onChange={(e) => setWeeks((ws) => ws.map((w, i) => (i === wi ? { ...w, title: e.target.value } : w)))}
                  className="min-w-[14rem] flex-1 font-semibold"
                  aria-label={`Week ${wi + 1} title`}
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Move week up"
                    disabled={wi === 0}
                    onClick={() =>
                      setWeeks((ws) => {
                        const copy = [...ws];
                        [copy[wi - 1], copy[wi]] = [copy[wi]!, copy[wi - 1]!];
                        return copy;
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-40"
                  >
                    <ArrowUpward fontSize="small" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move week down"
                    disabled={wi === weeks.length - 1}
                    onClick={() =>
                      setWeeks((ws) => {
                        const copy = [...ws];
                        [copy[wi + 1], copy[wi]] = [copy[wi]!, copy[wi + 1]!];
                        return copy;
                      })
                    }
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-40"
                  >
                    <ArrowDownward fontSize="small" />
                  </button>
                  <button
                    type="button"
                    aria-label="Duplicate week"
                    onClick={() =>
                      setWeeks((ws) => [...ws, { ...structuredClone(week), weekNumber: ws.length + 1, title: `${week.title} (Copy)` }])
                    }
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-white"
                  >
                    <ContentCopy fontSize="small" />
                  </button>
                  {weeks.length > 1 && (
                    <button
                      type="button"
                      aria-label="Delete week"
                      onClick={() => setWeeks((ws) => ws.filter((_, i) => i !== wi))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Delete fontSize="small" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3 pl-0 sm:pl-4">
                {week.modules.map((mod, mi) => (
                  <div key={mi} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-brand-700">Module {mi + 1}</span>
                      <Input
                        value={mod.title}
                        onChange={(e) =>
                          setWeeks((ws) =>
                            ws.map((w, i) =>
                              i === wi
                                ? { ...w, modules: w.modules.map((m, j) => (j === mi ? { ...m, title: e.target.value } : m)) }
                                : w,
                            ),
                          )
                        }
                        className="min-w-[12rem] flex-1"
                        aria-label="Module title"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setWeeks((ws) =>
                            ws.map((w, i) =>
                              i === wi
                                ? {
                                    ...w,
                                    modules: w.modules.map((m, j) =>
                                      j === mi
                                        ? {
                                            ...m,
                                            requirements: [
                                              ...m.requirements,
                                              {
                                                title: `Unit ${m.requirements.length + 1}`,
                                                description: "",
                                                learningObjective: "",
                                                requiredContentTypes: ["READING"],
                                                expectedMinutes: 30,
                                                isMandatory: true,
                                              },
                                            ],
                                          }
                                        : m,
                                    ),
                                  }
                                : w,
                            ),
                          )
                        }
                      >
                        + Add unit
                      </Button>
                      <button
                        type="button"
                        aria-label="Delete module"
                        onClick={() =>
                          setWeeks((ws) =>
                            ws.map((w, i) => (i === wi ? { ...w, modules: w.modules.filter((_, j) => j !== mi) } : w)),
                          )
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Delete fontSize="small" />
                      </button>
                    </div>

                    {mod.requirements.map((unit, ri) => (
                      <div key={ri} className="rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            value={unit.title}
                            onChange={(e) =>
                              setWeeks((ws) =>
                                ws.map((w, i) =>
                                  i === wi
                                    ? {
                                        ...w,
                                        modules: w.modules.map((m, j) =>
                                          j === mi
                                            ? {
                                                ...m,
                                                requirements: m.requirements.map((u, k) =>
                                                  k === ri ? { ...u, title: e.target.value } : u,
                                                ),
                                              }
                                            : m,
                                        ),
                                      }
                                    : w,
                                ),
                              )
                            }
                            placeholder="Unit title"
                            className="min-w-[12rem] flex-1 text-xs"
                          />
                          <Input
                            type="number"
                            min={5}
                            max={600}
                            value={unit.expectedMinutes}
                            onChange={(e) =>
                              setWeeks((ws) =>
                                ws.map((w, i) =>
                                  i === wi
                                    ? {
                                        ...w,
                                        modules: w.modules.map((m, j) =>
                                          j === mi
                                            ? {
                                                ...m,
                                                requirements: m.requirements.map((u, k) =>
                                                  k === ri ? { ...u, expectedMinutes: Number(e.target.value) || 30 } : u,
                                                ),
                                              }
                                            : m,
                                        ),
                                      }
                                    : w,
                                ),
                              )
                            }
                            className="w-20 text-xs"
                            title="Estimated minutes"
                          />
                          <label className="flex items-center gap-1 text-xs font-medium text-slate-700">
                            <input
                              type="checkbox"
                              checked={unit.isMandatory}
                              onChange={(e) =>
                                setWeeks((ws) =>
                                  ws.map((w, i) =>
                                    i === wi
                                      ? {
                                          ...w,
                                          modules: w.modules.map((m, j) =>
                                            j === mi
                                              ? {
                                                  ...m,
                                                  requirements: m.requirements.map((u, k) =>
                                                    k === ri ? { ...u, isMandatory: e.target.checked } : u,
                                                  ),
                                                }
                                              : m,
                                          ),
                                        }
                                      : w,
                                  ),
                                )
                              }
                            />
                            Mandatory
                          </label>
                          <button
                            type="button"
                            aria-label="Delete unit"
                            onClick={() =>
                              setWeeks((ws) =>
                                ws.map((w, i) =>
                                  i === wi
                                    ? {
                                        ...w,
                                        modules: w.modules.map((m, j) =>
                                          j === mi ? { ...m, requirements: m.requirements.filter((_, k) => k !== ri) } : m,
                                        ),
                                      }
                                    : w,
                                ),
                              )
                            }
                            className="rounded p-1 text-slate-400 hover:text-red-600"
                          >
                            <Delete fontSize="small" />
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {CONTENT_TYPES.map((ct) => {
                            const active = unit.requiredContentTypes.includes(ct.key);
                            return (
                              <button
                                key={ct.key}
                                type="button"
                                onClick={() =>
                                  setWeeks((ws) =>
                                    ws.map((w, i) =>
                                      i === wi
                                        ? {
                                            ...w,
                                            modules: w.modules.map((m, j) =>
                                              j === mi
                                                ? {
                                                    ...m,
                                                    requirements: m.requirements.map((u, k) => {
                                                      if (k !== ri) return u;
                                                      const next = active
                                                        ? u.requiredContentTypes.filter((x) => x !== ct.key)
                                                        : [...u.requiredContentTypes, ct.key];
                                                      return { ...u, requiredContentTypes: next.length ? next : [ct.key] };
                                                    }),
                                                  }
                                                : m,
                                            ),
                                          }
                                        : w,
                                    ),
                                  )
                                }
                                className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                                  active
                                    ? "bg-brand-600 text-white"
                                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                                }`}
                              >
                                {ct.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}

                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setWeeks((ws) =>
                      ws.map((w, i) =>
                        i === wi
                          ? { ...w, modules: [...w.modules, { title: `Module ${w.modules.length + 1}`, description: "", requirements: [] }] }
                          : w,
                      ),
                    )
                  }
                >
                  + Add module to Week {wi + 1}
                </Button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Blueprint Summary & Assign Mentor & Version History */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">5. Assign Mentor to Published Blueprint</h3>
          {data.course.participants.length > 0 && (
            <ul className="space-y-2 text-xs">
              {data.course.participants.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <span className="font-medium text-ink-900">
                    {p.user.firstName} {p.user.lastName} ({p.user.email})
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                    {p.mentorOfferStatus ?? "ACCEPTED"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Select value={assignMentorId} onChange={(e) => setAssignMentorId(e.target.value)} aria-label="Select mentor user" className="min-w-[14rem] flex-1">
              <option value="">Select mentor account…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.firstName} {u.lastName} · {u.email}
                </option>
              ))}
            </Select>
            <Button type="button" size="sm" onClick={() => void assignMentor()} loading={saving} className="gap-1">
              <PersonAddAlt1 fontSize="inherit" /> Assign mentor
            </Button>
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input type="checkbox" checked={autoAcceptMentor} onChange={(e) => setAutoAcceptMentor(e.target.checked)} />
            Auto-accept immediately (skip pending invitation step)
          </label>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">6. Blueprint Summary & Version History</h3>
          {metrics && (
            <div className="grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-5">
              <div className="rounded-lg bg-slate-50 p-2"><p className="font-bold text-ink-900">{metrics.totalWeeks}</p><p className="text-slate-500">Weeks</p></div>
              <div className="rounded-lg bg-slate-50 p-2"><p className="font-bold text-ink-900">{metrics.totalModules}</p><p className="text-slate-500">Modules</p></div>
              <div className="rounded-lg bg-slate-50 p-2"><p className="font-bold text-ink-900">{metrics.totalLessons}</p><p className="text-slate-500">Units</p></div>
              <div className="rounded-lg bg-slate-50 p-2"><p className="font-bold text-ink-900">{metrics.learningHours}h</p><p className="text-slate-500">Hours</p></div>
              <div className="rounded-lg bg-slate-50 p-2"><p className="font-bold text-ink-900">{metrics.projectCount}</p><p className="text-slate-500">Projects</p></div>
            </div>
          )}
          {metrics && metrics.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 space-y-1">
              {metrics.warnings.map((w, i) => (
                <p key={i} className="flex items-center gap-1.5"><WarningAmber fontSize="inherit" /> {w}</p>
              ))}
            </div>
          )}
          <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
            {versions.map((v) => (
              <div key={v.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-1.5">
                <span>
                  <strong>v{v.versionNumber}</strong> · {v.status} {v.isImmutable && "(Immutable)"}
                </span>
                <Button type="button" size="sm" variant="ghost" onClick={() => void revertVersion(v.id)} className="gap-1 text-xs">
                  <RestoreIcon fontSize="inherit" /> Clone to draft
                </Button>
              </div>
            ))}
          </div>
          {versions.length >= 2 && (
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <Select value={compareFrom} onChange={(e) => setCompareFrom(e.target.value)} aria-label="Compare from version" className="w-28">
                {versions.map((v) => <option key={v.id} value={v.id}>v{v.versionNumber}</option>)}
              </Select>
              <span>→</span>
              <Select value={compareTo} onChange={(e) => setCompareTo(e.target.value)} aria-label="Compare to version" className="w-28">
                {versions.map((v) => <option key={v.id} value={v.id}>v{v.versionNumber}</option>)}
              </Select>
              <Button type="button" size="sm" variant="secondary" onClick={() => void compareVersions()} className="gap-1">
                <CompareArrows fontSize="inherit" /> Compare
              </Button>
            </div>
          )}
          {diffResult && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-1">
              <p className="font-semibold">Diff v{diffResult.fromVersionNumber} → v{diffResult.toVersionNumber}</p>
              <p className="text-emerald-700">Added: {diffResult.addedRequirements.length} · Removed: {diffResult.removedRequirements.length} · Modified: {diffResult.modifiedRequirements.length}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
