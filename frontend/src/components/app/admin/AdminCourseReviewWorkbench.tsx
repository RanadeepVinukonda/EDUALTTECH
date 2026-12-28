"use client";

import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { notifyError, notifySuccess } from "@/lib/notify";
import type { CourseQaReport } from "@/lib/ecosystem-types";
import Button, { buttonClass } from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import Link from "next/link";
import CheckCircle from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import WarningAmber from "@mui/icons-material/WarningAmber";

interface ReviewPayload {
  course: { id: string; slug: string; title: string; lifecycleStatus: string; status: string };
  activeDraft: {
    id: string;
    versionNumber: number;
    status: string;
    reviews: Array<{
      id: string;
      status: string;
      submittedAt: string;
      comments: Array<{
        id: string;
        targetType: string;
        targetId: string;
        comment: string;
        severity: "BLOCKER" | "SUGGESTION";
        isResolved: boolean;
        author: { firstName: string; lastName: string };
      }>;
    }>;
  } | null;
  qa: CourseQaReport | null;
  versionDiff: {
    fromVersionNumber: number;
    toVersionNumber: number;
    addedLessons: Array<{ title: string }>;
    removedLessons: Array<{ title: string; impactedProgressCount: number }>;
    impactedLearnersCount: number;
  } | null;
}

export default function AdminCourseReviewWorkbench({ courseId }: { courseId: string }) {
  const [data, setData] = useState<ReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [commentTargetType, setCommentTargetType] = useState("COURSE");
  const [commentTargetId] = useState(courseId);
  const [commentText, setCommentText] = useState("");
  const [commentSeverity, setCommentSeverity] = useState<"BLOCKER" | "SUGGESTION">("BLOCKER");
  const [exceptionReqId, setExceptionReqId] = useState("");
  const [exceptionReason, setExceptionReason] = useState("");
  const [migrationStrategy, setMigrationStrategy] = useState<"NEW_ENROLLMENTS_ONLY" | "SAFE_ADDITIVE_PRESERVE_PROGRESS" | "OPT_IN">("NEW_ENROLLMENTS_ONLY");

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await apiGet<ReviewPayload>(`/admin/reviews/courses/${courseId}`));
    } catch (e) {
      setError(describeError(e, "Could not load course review workbench."));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <Spinner label="Loading Review & QA Workbench…" />;
  if (error || !data) return <ErrorState message={error ?? "Unavailable"} onRetry={() => void load()} />;

  const draft = data.activeDraft;
  const latestReview = draft?.reviews[0] ?? null;
  const qa = data.qa;

  async function addComment(e: React.FormEvent) {
    e.preventDefault();
    if (!latestReview || commentText.trim().length < 3) return;
    setBusy(true);
    try {
      await apiPost(`/admin/reviews/courses/${courseId}/comments`, {
        reviewId: latestReview.id,
        targetType: commentTargetType,
        targetId: commentTargetId || courseId,
        comment: commentText.trim(),
        severity: commentSeverity,
      });
      notifySuccess("Review feedback posted.");
      setCommentText("");
      await load();
    } catch (err) {
      notifyError(describeError(err, "Could not post review feedback."));
    } finally {
      setBusy(false);
    }
  }

  async function decide(decision: "CHANGES_REQUESTED" | "APPROVED") {
    if (!latestReview) return;
    setBusy(true);
    try {
      await apiPost(`/admin/reviews/courses/${courseId}/decision`, { reviewId: latestReview.id, decision });
      notifySuccess(decision === "APPROVED" ? "Course approved for publication!" : "Requested changes sent to mentor.");
      await load();
    } catch (err) {
      notifyError(describeError(err, "Could not record review decision."));
    } finally {
      setBusy(false);
    }
  }

  async function publishVersion() {
    if (!draft) return;
    setBusy(true);
    try {
      await apiPost(`/admin/reviews/courses/${courseId}/publish`, {
        courseVersionId: draft.id,
        migrationStrategy,
      });
      notifySuccess("CourseVersion published to catalog!");
      await load();
    } catch (err) {
      notifyError(describeError(err, "Could not publish course version."));
    } finally {
      setBusy(false);
    }
  }

  async function grantException(e: React.FormEvent) {
    e.preventDefault();
    if (!draft || !exceptionReqId || exceptionReason.trim().length < 5) return;
    setBusy(true);
    try {
      await apiPost(`/admin/reviews/courses/${courseId}/compliance-exceptions`, {
        courseVersionId: draft.id,
        requirementId: exceptionReqId,
        reason: exceptionReason.trim(),
      });
      notifySuccess("Compliance exception recorded.");
      setExceptionReqId("");
      setExceptionReason("");
      await load();
    } catch (err) {
      notifyError(describeError(err, "Could not grant exception."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-ink-900">Course Review, Compliance & Publication</h2>
          <p className="text-xs text-slate-600">
            Active version: v{draft?.versionNumber ?? 1} · Lifecycle: <strong>{data.course.lifecycleStatus.replace(/_/g, " ")}</strong>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/learn/${data.course.slug}`} className={buttonClass("secondary", "sm")}>
            Preview Learner Player
          </Link>
          {draft && (
            <Button type="button" size="sm" onClick={() => void publishVersion()} loading={busy}>
              Publish v{draft.versionNumber}
            </Button>
          )}
        </div>
      </div>

      {/* Automated QA & Compliance Report */}
      {qa && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink-900">Blueprint Compliance Engine</h3>
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
                {qa.compliance.completionPct}% complete ({qa.compliance.fulfilledCount}/{qa.compliance.totalRequirements})
              </span>
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
              {qa.compliance.items.map((item) => (
                <div key={item.requirementId} className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2">
                  <div>
                    <p className="font-medium text-ink-900">{item.weekTitle} · {item.title}</p>
                    <p className="text-slate-500">Required: {item.requiredContentTypes.join(", ")}</p>
                    {item.missingItems.length > 0 && <p className="text-red-600">Missing: {item.missingItems.join(", ")}</p>}
                    {item.invalidReasons.length > 0 && <p className="text-red-600">Invalid: {item.invalidReasons.join("; ")}</p>}
                    {item.exceptionReason && <p className="text-amber-700">Exception: {item.exceptionReason}</p>}
                  </div>
                  <span className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold ${
                    item.fulfilmentStatus === "FULFILLED" ? "bg-emerald-50 text-emerald-800" :
                    item.fulfilmentStatus === "EXEMPTED" ? "bg-amber-50 text-amber-800" :
                    "bg-red-50 text-red-800"
                  }`}>
                    {item.fulfilmentStatus}
                  </span>
                </div>
              ))}
            </div>
            {qa.compliance.items.some((i) => i.fulfilmentStatus === "MISSING") && (
              <form onSubmit={grantException} className="flex flex-wrap gap-2 border-t border-slate-200 pt-3 text-xs">
                <Select value={exceptionReqId} onChange={(e) => setExceptionReqId(e.target.value)} className="min-w-[12rem] flex-1">
                  <option value="">Grant exception for requirement…</option>
                  {qa.compliance.items.filter((i) => i.fulfilmentStatus === "MISSING").map((i) => (
                    <option key={i.requirementId} value={i.requirementId}>{i.title}</option>
                  ))}
                </Select>
                <input
                  value={exceptionReason}
                  onChange={(e) => setExceptionReason(e.target.value)}
                  placeholder="Documented reason…"
                  className="min-w-[12rem] flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
                />
                <Button type="submit" size="sm" variant="secondary" disabled={busy}>Authorize exception</Button>
              </form>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-semibold text-ink-900">Automated Course QA Checks</h3>
            {qa.blockers.length === 0 ? (
              <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle fontSize="small" /> Zero publication blockers detected.
              </p>
            ) : (
              <div className="space-y-1.5 text-xs text-red-700">
                {qa.blockers.map((b, i) => (
                  <p key={i} className="flex items-start gap-1.5 rounded-lg bg-red-50 p-2">
                    <ErrorIcon fontSize="inherit" className="mt-0.5 shrink-0" />
                    <span>{b.message}</span>
                  </p>
                ))}
              </div>
            )}
            {qa.warnings.length > 0 && (
              <div className="space-y-1.5 text-xs text-amber-800">
                {qa.warnings.map((w, i) => (
                  <p key={i} className="flex items-start gap-1.5 rounded-lg bg-amber-50 p-2">
                    <WarningAmber fontSize="inherit" className="mt-0.5 shrink-0" />
                    <span>{w.message}</span>
                  </p>
                ))}
              </div>
            )}
            {data.versionDiff && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
                <p className="font-semibold text-ink-900">Controlled Version Migration ({data.versionDiff.impactedLearnersCount} active learners)</p>
                <p className="text-slate-600">
                  +{data.versionDiff.addedLessons.length} lessons · -{data.versionDiff.removedLessons.length} removed
                </p>
                <Select
                  value={migrationStrategy}
                  onChange={(e) => setMigrationStrategy(e.target.value as typeof migrationStrategy)}
                  aria-label="Learner version migration strategy"
                >
                  <option value="NEW_ENROLLMENTS_ONLY">Keep enrolled learners on v{data.versionDiff.fromVersionNumber} (safest)</option>
                  <option value="SAFE_ADDITIVE_PRESERVE_PROGRESS">Upgrade enrolled learners safely preserving progress</option>
                  <option value="OPT_IN">Allow learner opt-in</option>
                </Select>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Item-level Review Decision */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink-900">Reviewer Feedback & Approval Decision</h3>
          {latestReview && (
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="secondary" loading={busy} onClick={() => void decide("CHANGES_REQUESTED")}>
                Request changes
              </Button>
              <Button type="button" size="sm" loading={busy} onClick={() => void decide("APPROVED")}>
                Approve submission
              </Button>
            </div>
          )}
        </div>

        {!latestReview ? (
          <p className="text-xs text-slate-500">No mentor submission pending review yet. Mentors submit from their Course Creation Studio.</p>
        ) : (
          <>
            <form onSubmit={addComment} className="grid gap-2 sm:grid-cols-4">
              <Select value={commentTargetType} onChange={(e) => setCommentTargetType(e.target.value)}>
                <option value="COURSE">Course Overall</option>
                <option value="READING">Reading</option>
                <option value="VIDEO">Video</option>
                <option value="ASSIGNMENT">Assignment</option>
                <option value="PROJECT">Project</option>
                <option value="LIVE_SESSION">Live Session</option>
              </Select>
              <Select value={commentSeverity} onChange={(e) => setCommentSeverity(e.target.value as "BLOCKER" | "SUGGESTION")}>
                <option value="BLOCKER">Blocker</option>
                <option value="SUGGESTION">Suggestion</option>
              </Select>
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write item-specific feedback…"
                className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <Button type="submit" size="sm" loading={busy}>Add comment</Button>
            </form>

            <ul className="space-y-2 text-xs">
              {latestReview.comments.map((c) => (
                <li key={c.id} className="flex items-start justify-between rounded-lg border border-slate-200 px-3 py-2">
                  <div>
                    <span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${c.severity === "BLOCKER" ? "bg-red-50 text-red-700" : "bg-slate-100 text-slate-700"}`}>
                      {c.severity} · {c.targetType}
                    </span>
                    <span className="text-ink-900">{c.comment}</span>
                  </div>
                  <span className={`shrink-0 font-semibold ${c.isResolved ? "text-emerald-700" : "text-amber-700"}`}>
                    {c.isResolved ? "Resolved" : "Open"}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
