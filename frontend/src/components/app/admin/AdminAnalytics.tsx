"use client";

import { useCallback, useState } from "react";
import { apiGet, apiPost } from "@/lib/api";
import type { AnalyticsData, AnalyticsFinancialLedger, AnalyticsSupplyDemandRow, AnalyticsTopCourse } from "@/lib/app-types";
import { formatDate, formatMoney } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import ErrorState from "@/components/ui/ErrorState";
import { AdminHeader, Panel, Skeleton, StatusPill, statusTone, useAsync } from "./admin-ui";
import { cn } from "@/lib/cn";

const RANGES = [
  { value: "7d", label: "7 days" },
  { value: "30d", label: "30 days" },
  { value: "90d", label: "90 days" },
  { value: "12m", label: "12 months" },
] as const;
type Range = (typeof RANGES)[number]["value"];

const isMonthly = (d: string) => /^\d{4}-\d{2}$/.test(d);
const bucketLabel = (d: string) => (isMonthly(d) ? d : formatDate(d, { day: "numeric", month: "short" }));

export default function AdminAnalytics() {
  const [range, setRange] = useState<Range>("30d");
  const fetchData = useCallback(() => apiGet<AnalyticsData>("/admin/analytics", { range }), [range]);
  const { data, error, loading, reload } = useAsync(fetchData, [range]);

  return (
    <div className="space-y-8">
      <AdminHeader
        title="Analytics"
        description="Registrations, enrolments and revenue."
        actions={
          <div role="group" aria-label="Date range" className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={range === r.value}
                onClick={() => setRange(r.value)}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-semibold transition",
                  range === r.value ? "bg-white text-ink-900" : "text-slate-600 hover:text-ink-900",
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : loading || !data ? (
        <div className="space-y-4">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : (
        <AnalyticsBody data={data} onReload={reload} />
      )}
    </div>
  );
}

function AnalyticsBody({ data, onReload }: { data: AnalyticsData; onReload: () => void }) {
  const series = data.series;
  const totals = series.reduce(
    (acc, p) => ({
      revenuePaise: acc.revenuePaise + p.revenuePaise,
      newUsers: acc.newUsers + p.newUsers,
      enrollments: acc.enrollments + p.enrollments,
    }),
    { revenuePaise: 0, newUsers: 0, enrollments: 0 },
  );
  const empty = totals.revenuePaise === 0 && totals.newUsers === 0 && totals.enrollments === 0;

  return (
    <div className="space-y-6">
      {empty && (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white px-5 py-4 text-sm text-slate-500">
          No registrations, enrolments or paid orders were recorded in this period. This is a genuine zero, not missing data.
        </p>
      )}

      <SeriesChart
        title="Paid revenue"
        summary={`Total ${formatMoney(totals.revenuePaise)} over ${series.length} buckets.`}
        points={series.map((p) => ({ label: p.date, value: p.revenuePaise }))}
        formatValue={(v) => formatMoney(v)}
      />
      <SeriesChart
        title="New registrations"
        summary={`${totals.newUsers} new accounts over ${series.length} buckets.`}
        points={series.map((p) => ({ label: p.date, value: p.newUsers }))}
        formatValue={(v) => new Intl.NumberFormat().format(v)}
      />
      <SeriesChart
        title="New enrolments"
        summary={`${totals.enrollments} learner enrolments over ${series.length} buckets.`}
        points={series.map((p) => ({ label: p.date, value: p.enrollments }))}
        formatValue={(v) => new Intl.NumberFormat().format(v)}
      />

      {data.financialLedger && <FinancialLedgerPanel ledger={data.financialLedger} onReload={onReload} />}
      {data.supplyDemand && <SupplyDemandPanel rows={data.supplyDemand} />}
      <div className="grid gap-6 lg:grid-cols-2">
        {data.applicationsFunnel && <ApplicationsFunnelPanel funnel={data.applicationsFunnel} />}
        {data.notificationsSummary && (
          <OperationsPanel
            users={data.usersBreakdown}
            engagement={data.engagement}
            notifications={data.notificationsSummary}
          />
        )}
      </div>

      <TopCourses courses={data.topCourses} />
    </div>
  );
}

function FinancialLedgerPanel({
  ledger,
  onReload,
}: {
  ledger: AnalyticsFinancialLedger;
  onReload: () => void;
}) {
  const [settlements, setSettlements] = useState<
    Array<{
      id: string;
      amountPaise: number;
      currency: string;
      status: string;
      referenceNote: string | null;
      mentor: { firstName: string; lastName: string; email: string } | null;
    }> | null
  >(null);
  const [loadingSettlements, setLoadingSettlements] = useState(false);

  async function loadPendingSettlements() {
    setLoadingSettlements(true);
    try {
      const res = await apiGet<{
        settlements: NonNullable<typeof settlements>;
      }>("/admin/settlements", { status: "PENDING", limit: 15 });
      setSettlements(res.settlements);
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Could not load settlements.");
    } finally {
      setLoadingSettlements(false);
    }
  }

  async function markSettlementPaid(id: string) {
    try {
      await apiPost(`/admin/settlements/${id}/mark-paid`, {});
      notifySuccess("Mentor settlement marked paid.");
      await loadPendingSettlements();
      onReload();
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Could not mark settlement paid.");
    }
  }

  return (
    <Panel title="Financial ledger & payouts" description={ledger.note}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Gross revenue", formatMoney(ledger.grossRevenuePaise)],
          ["Net revenue (after gateway & refunds)", formatMoney(ledger.netRevenuePaise)],
          ["Platform share", formatMoney(ledger.platformSharePaise)],
          ["Mentor share accrued", formatMoney(ledger.mentorSharePaise)],
          ["Gateway fees (Razorpay)", formatMoney(ledger.gatewayFeePaise)],
          ["Refunded", formatMoney(ledger.refundedPaise)],
          ["Pending settlements", formatMoney(ledger.pendingSettlementsPaise)],
          ["Paid settlements", formatMoney(ledger.paidSettlementsPaise)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-1 text-lg font-bold text-ink-900 tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => void loadPendingSettlements()}
          disabled={loadingSettlements}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-900 hover:bg-slate-50"
        >
          {loadingSettlements ? "Loading pending settlements…" : "Inspect pending mentor settlements"}
        </button>

        {settlements && (
          <div className="mt-3 overflow-x-auto">
            {settlements.length === 0 ? (
              <p className="text-xs text-slate-500">No pending mentor payouts.</p>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Mentor</th>
                    <th className="py-2 pr-3 font-semibold">Reference</th>
                    <th className="py-2 pr-3 font-semibold">Amount</th>
                    <th className="py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {settlements.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2 pr-3 font-medium text-ink-900">
                        {s.mentor ? `${s.mentor.firstName} ${s.mentor.lastName}` : "Mentor"}
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{s.referenceNote ?? "—"}</td>
                      <td className="py-2 pr-3 font-semibold tabular-nums">{formatMoney(s.amountPaise)}</td>
                      <td className="py-2">
                        <button
                          type="button"
                          onClick={() => void markSettlementPaid(s.id)}
                          className="rounded-md bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-700"
                        >
                          Mark paid
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </Panel>
  );
}

function SupplyDemandPanel({ rows }: { rows: AnalyticsSupplyDemandRow[] }) {
  const shortages = rows.filter((r) => r.shortageFlag);
  return (
    <Panel
      title="Mentor supply vs. learner demand"
      description="Tracks active learners and poll demand against approved mentor seat capacity."
    >
      {shortages.length > 0 && (
        <div
          role="alert"
          className="mb-4 flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="font-semibold">
              Demand exceeds mentor supply on {shortages.length} course{shortages.length === 1 ? "" : "s"} — hire mentors
            </p>
            <p className="mt-0.5 text-xs text-amber-900">
              Review pending mentor applications or recruit mentors for: {shortages.map((s) => s.title).join(", ")}.
            </p>
          </div>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No published courses available.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th className="py-2 pr-3 font-semibold">Course</th>
                <th className="py-2 pr-3 font-semibold">Learners</th>
                <th className="py-2 pr-3 font-semibold">Mentors</th>
                <th className="py-2 pr-3 font-semibold">Seats left</th>
                <th className="py-2 pr-3 font-semibold">Open poll votes</th>
                <th className="py-2 font-semibold">Supply status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.courseId}>
                  <th scope="row" className="py-2 pr-3 font-medium text-ink-900">{r.title}</th>
                  <td className="py-2 pr-3 tabular-nums">{r.enrolledLearners}</td>
                  <td className="py-2 pr-3 tabular-nums">{r.approvedMentors} ({r.utilizationPct}%)</td>
                  <td className="py-2 pr-3 tabular-nums">{r.remainingSeats}</td>
                  <td className="py-2 pr-3 tabular-nums">{r.openPollDemand}</td>
                  <td className="py-2">
                    <StatusPill tone={r.shortageFlag ? "amber" : "emerald"}>
                      {r.shortageFlag ? r.shortageReason ?? "Shortage" : "Healthy"}
                    </StatusPill>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}

function ApplicationsFunnelPanel({
  funnel,
}: {
  funnel: NonNullable<AnalyticsData["applicationsFunnel"]>;
}) {
  const stages = ["SUBMITTED", "UNDER_REVIEW", "INTERVIEW_SCHEDULED", "ACCEPTED", "REJECTED"];
  return (
    <Panel
      title="Mentor applications funnel"
      description={`Average time to review: ${funnel.avgReviewHours} hours.`}
    >
      <div className="space-y-2">
        {stages.map((stage) => (
          <div key={stage} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span className="font-medium text-slate-700">{stage.replaceAll("_", " ")}</span>
            <span className="font-bold text-ink-900 tabular-nums">{funnel.byStatus[stage] ?? 0}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function OperationsPanel({
  users,
  engagement,
  notifications,
}: {
  users?: AnalyticsData["usersBreakdown"];
  engagement?: AnalyticsData["engagement"];
  notifications: NonNullable<AnalyticsData["notificationsSummary"]>;
}) {
  return (
    <Panel title="Engagement & notifications" description="Course completion and queue delivery health.">
      <div className="grid gap-2 sm:grid-cols-2">
        {users && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs">
            <p className="font-semibold text-slate-600">Users</p>
            <p className="mt-1 text-base font-bold text-ink-900 tabular-nums">{users.total} total</p>
            <p className="text-slate-500">{users.learners} learner seats · {users.mentors} mentor seats</p>
          </div>
        )}
        {engagement && (
          <div className="rounded-lg bg-slate-50 p-3 text-xs">
            <p className="font-semibold text-slate-600">Completion rate</p>
            <p className="mt-1 text-base font-bold text-ink-900 tabular-nums">{engagement.completionRatePct}%</p>
            <p className="text-slate-500">
              {engagement.completedEnrollments}/{engagement.totalEnrollments} enrollments · {engagement.trackedEvents} funnel events
            </p>
          </div>
        )}
        <div className="rounded-lg bg-slate-50 p-3 text-xs sm:col-span-2">
          <p className="font-semibold text-slate-600">Notification delivery health</p>
          <p className="mt-1 text-slate-700 tabular-nums">
            Sent: <strong>{notifications.sent}</strong> · Queued: <strong>{notifications.queued + notifications.pending}</strong> · Failed:{" "}
            <strong>{notifications.failed}</strong> · Skipped (unconfigured/pref): <strong>{notifications.skipped}</strong> · Unread in-app:{" "}
            <strong>{notifications.unreadInApp}</strong>
          </p>
        </div>
      </div>
    </Panel>
  );
}

function SeriesChart({
  title,
  summary,
  points,
  formatValue,
}: {
  title: string;
  summary: string;
  points: { label: string; value: number }[];
  formatValue: (v: number) => string;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const peak = points.reduce((a, b) => (b.value > a.value ? b : a), points[0] ?? { label: "", value: 0 });

  return (
    <Panel title={title} description={summary}>
      {points.length === 0 ? (
        <p className="text-sm text-slate-500">No buckets returned for this range.</p>
      ) : (
        <>
          <div className="overflow-x-auto pb-2" aria-hidden>
            <div className="flex h-40 min-w-full items-end gap-1">
              {points.map((p, i) => (
                <div
                  key={`${p.label}-${i}`}
                  title={`${p.label}: ${formatValue(p.value)}`}
                  className="flex h-full min-w-[6px] flex-1 flex-col justify-end"
                >
                  <div
                    className="w-full rounded-t bg-brand-600"
                    style={{ height: `${Math.max(p.value > 0 ? 2 : 0, (p.value / max) * 100)}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1 flex min-w-full justify-between text-[11px] text-slate-400">
              <span>{bucketLabel(points[0].label)}</span>
              <span>{bucketLabel(points[points.length - 1].label)}</span>
            </div>
          </div>

          <details className="mt-2">
            <summary className="cursor-pointer text-sm font-semibold text-brand-700">View data table</summary>
            <div className="mt-3 max-h-64 overflow-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{title} by bucket</caption>
                <thead className="sticky top-0 bg-white text-xs text-slate-500">
                  <tr>
                    <th scope="col" className="py-2 pr-4 font-semibold">Bucket</th>
                    <th scope="col" className="py-2 font-semibold">{title}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {points.map((p, i) => (
                    <tr key={`${p.label}-${i}`}>
                      <th scope="row" className="py-1.5 pr-4 font-normal text-slate-600">{bucketLabel(p.label)}</th>
                      <td className="py-1.5 text-ink-900 tabular-nums">{formatValue(p.value)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          {peak.value > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Peak {formatValue(peak.value)} on {bucketLabel(peak.label)}.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

function TopCourses({ courses }: { courses: AnalyticsTopCourse[] }) {
  return (
    <Panel title="Most-enrolled courses" description="Courses ranked by active learners.">
      {courses.length === 0 ? (
        <p className="text-sm text-slate-500">No courses to rank yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead className="text-xs text-slate-500">
              <tr>
                <th scope="col" className="py-2 pr-4 font-semibold">Course</th>
                <th scope="col" className="py-2 pr-4 font-semibold">Status</th>
                <th scope="col" className="py-2 pr-4 font-semibold">Price</th>
                <th scope="col" className="py-2 font-semibold">Active learners</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.map((c) => (
                <tr key={c.id}>
                  <th scope="row" className="py-2 pr-4 font-medium text-ink-900">{c.title}</th>
                  <td className="py-2 pr-4">
                    <StatusPill tone={statusTone(c.status)}>{c.status.toLowerCase()}</StatusPill>
                  </td>
                  <td className="py-2 pr-4 text-slate-600">{c.pricePaise > 0 ? formatMoney(c.pricePaise) : "Free"}</td>
                  <td className="py-2 font-semibold text-ink-900 tabular-nums">{c.enrolledCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
