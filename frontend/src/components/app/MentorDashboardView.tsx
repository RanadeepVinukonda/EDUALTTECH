"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PlayArrow from "@mui/icons-material/PlayArrow";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import type { Application, DashboardData, MeetingRow, MentoringRow } from "@/lib/app-types";
import type { CourseListItem } from "@/lib/types";
import { APPLICATION_STATUS_META } from "@/lib/mentor";
import { formatCountdown, formatDate } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import ExploreCoursesEmptyState from "@/components/app/ExploreCoursesEmptyState";
import { meetingLabel } from "@/components/landing/CourseCardLive";

interface StudioAssignmentRow {
  participantId: string;
  mentorOfferStatus: "PENDING" | "ACCEPTED" | "DECLINED";
  course: { id: string; slug: string; title: string; category: string; lifecycleStatus: string };
  complianceSummary: { completionPct: number; missingCount: number; totalRequirements: number } | null;
  pendingSubmissionsCount: number;
}

export default function MentorDashboardView() {
  const [courses, setCourses] = useState<MentoringRow[] | null>(null);
  const [assignments, setAssignments] = useState<StudioAssignmentRow[]>([]);
  const [exploreCourses, setExploreCourses] = useState<CourseListItem[]>([]);
  const [apps, setApps] = useState<Application[] | null>(null);
  const [upcomingMeetings, setUpcomingMeetings] = useState<MeetingRow[]>([]);
  const [oneOnOneSessions, setOneOnOneSessions] = useState<MeetingRow[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [linkDraftFor, setLinkDraftFor] = useState<string | null>(null);
  const [linkDraftUrl, setLinkDraftUrl] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [mine, appData, dash, catalog, studioAssign] = await Promise.all([
        apiGet<MyCoursesPayload>("/courses/mine"),
        apiGet<{ applications: Application[] }>("/applications/mine"),
        apiGet<DashboardData>("/dashboard").catch(() => null),
        apiGet<{ items: CourseListItem[] }>("/courses", { limit: 3, sort: "newest" }).catch(() => null),
        apiGet<{ assignments: StudioAssignmentRow[] }>("/mentor/assignments").catch(() => ({ assignments: [] })),
      ]);
      setCourses(mine.mentoring);
      setAssignments(studioAssign.assignments);
      setExploreCourses(catalog?.items ?? []);
      setApps(appData.applications);
      const teachingIds = new Set(mine.mentoring.map((m) => m.courseId));
      setUpcomingMeetings((dash?.upcomingMeetings ?? []).filter((m) => teachingIds.has(m.courseId)));
      setOneOnOneSessions((dash?.oneOnOneSessions ?? []).filter((m) => teachingIds.has(m.courseId)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load your mentor area.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function toggleShare(m: MeetingRow, overrideUrl?: string) {
    const urlToUse = (overrideUrl ?? m.meetingUrl ?? "").trim();
    if (!m.isLinkShared && !urlToUse) {
      setLinkDraftFor(m.id);
      setLinkDraftUrl("");
      return;
    }
    setBusyId(m.id);
    try {
      await apiPatch(`/meetings/${m.id}`, { meetingUrl: urlToUse, isLinkShared: !m.isLinkShared });
      setLinkDraftFor(null);
      setLinkDraftUrl("");
      notifySuccess(!m.isLinkShared ? "Meeting link shared." : "Meeting link hidden.");
      await load();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not update link sharing.");
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!courses || !apps) return <Spinner label="Loading mentor area…" />;

  const acceptedUnassigned = apps.filter(
    (a) => a.status === "ACCEPTED" && !courses.some((c) => c.course.id === a.course.id),
  );
  const nextClass = upcomingMeetings[0] ?? null;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header className="flex flex-col gap-2 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink-900">Mentor Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            {courses.length} course{courses.length === 1 ? "" : "s"} teaching · {oneOnOneSessions.length} booked 1-on-1 session{oneOnOneSessions.length === 1 ? "" : "s"} · {apps.length} application{apps.length === 1 ? "" : "s"}
          </p>
        </div>
        <Link
          href="/dashboard/mentor/apply"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-paper px-4 py-2 text-sm font-semibold text-ink-700 transition hover:border-brand-500 hover:text-brand-800"
        >
          Apply to mentor a course
        </Link>
      </header>

      {/* Pending Blueprint Invitations */}
      {assignments.filter((a) => a.mentorOfferStatus === "PENDING").length > 0 && (
        <section className="rounded-xl border border-brand-300 bg-brand-50/40 p-5 space-y-3">
          <h2 className="font-display text-base font-semibold text-ink-900">
            New Blueprint Assignments Awaiting Acceptance
          </h2>
          <div className="space-y-2">
            {assignments
              .filter((a) => a.mentorOfferStatus === "PENDING")
              .map((a) => (
                <div key={a.participantId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-white p-3">
                  <div>
                    <p className="font-semibold text-sm text-ink-900">{a.course.title}</p>
                    <p className="text-xs text-slate-600">{a.course.category} · Blueprint published & ready to author</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busyId === a.course.id}
                      onClick={async () => {
                        setBusyId(a.course.id);
                        try {
                          await apiPost(`/mentor/assignments/${a.course.id}/respond`, { action: "ACCEPT" });
                          notifySuccess("Assignment accepted! Opening studio.");
                          await load();
                        } catch (err) {
                          notifyError(err instanceof Error ? err.message : "Could not accept assignment.");
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                    >
                      Accept assignment
                    </button>
                    <Link
                      href={`/dashboard/mentor/courses/${a.course.slug}`}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-ink-700"
                    >
                      Inspect blueprint
                    </Link>
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Next Scheduled Teaching Session + Link & Countdown */}
      {nextClass && (
        <section className="rounded-xl border border-brand-200 bg-white p-5 shadow-2xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                Next Class ·{" "}
                {new Date(nextClass.scheduledAt).getTime() > now
                  ? `Starts in ${formatCountdown(new Date(nextClass.scheduledAt).getTime() - now)}`
                  : "Live / Starting"}
              </p>
              <h2 className="mt-1 font-display text-lg font-semibold text-ink-900">{nextClass.title}</h2>
              <p className="mt-0.5 text-sm text-slate-600">
                {nextClass.course.title} · {formatDate(nextClass.scheduledAt)} · {nextClass.durationMin} min
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {nextClass.meetingUrl && (
                <a
                  href={nextClass.meetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                >
                  <PlayArrow sx={{ fontSize: 17 }} /> Open class link
                </a>
              )}
              <button
                type="button"
                disabled={busyId === nextClass.id}
                onClick={() => void toggleShare(nextClass)}
                className="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-paper px-3.5 text-xs font-semibold text-ink-700 hover:border-brand-500"
              >
                {nextClass.isLinkShared ? "Hide from students" : "Share link with students"}
              </button>
            </div>
          </div>
          {linkDraftFor === nextClass.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (linkDraftUrl.trim()) void toggleShare(nextClass, linkDraftUrl.trim());
              }}
              className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3"
            >
              <input
                type="url"
                required
                value={linkDraftUrl}
                onChange={(e) => setLinkDraftUrl(e.target.value)}
                placeholder="https://meet..."
                aria-label="Meeting join URL"
                className="h-9 min-w-[14rem] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs outline-none focus:border-brand-600"
              />
              <button
                type="submit"
                disabled={busyId === nextClass.id || !linkDraftUrl.trim()}
                className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
              >
                Save &amp; share
              </button>
              <button
                type="button"
                onClick={() => setLinkDraftFor(null)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
            </form>
          )}
        </section>
      )}

      <section aria-labelledby="teaching-h">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 id="teaching-h" className="font-display text-lg font-semibold text-ink-900">
              {courses.length > 0 ? "Courses teaching" : "Explore courses to mentor"}
            </h2>
            {courses.length === 0 && (
              <p className="mt-1 text-sm text-muted">
                You haven&apos;t started mentoring a course yet — explore our Education and Alternate Skill tracks.
              </p>
            )}
          </div>
          <p className="text-xs text-slate-500">{courses.length} assigned course{courses.length === 1 ? "" : "s"}</p>
        </div>
        {courses.length === 0 ? (
          <ExploreCoursesEmptyState mode="mentor" courses={exploreCourses} />
        ) : (
          <ul className="divide-y divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-paper">
            {courses.map((c) => (
              <li key={c.id} className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate font-display text-base font-semibold text-ink-900">{c.course.title}</h3>
                    {c.course.status !== "PUBLISHED" && (
                      <span className="rounded bg-amber-50 px-2 py-1 text-[11px] font-semibold capitalize text-amber-900">
                        {c.course.status.toLowerCase()}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-600">{c.course.category}</p>
                  <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-2 sm:grid-cols-3">
                    <div>
                      <dt className="text-xs font-semibold text-slate-600">Learners</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-ink-900">{c.course._count?.participants ?? 0}</dd>
                    </div>
                    <div>
                      <dt className="text-xs font-semibold text-slate-600">Lessons live</dt>
                      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-ink-900">{c.lessonsPublished ?? 0}/{c.lessonsTotal ?? 0}</dd>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <dt className="text-xs font-semibold text-slate-600">Next meeting</dt>
                      <dd className="mt-0.5 text-sm font-semibold text-ink-900">{c.nextMeetingAt ? meetingLabel(c.nextMeetingAt) : "Not scheduled"}</dd>
                    </div>
                  </dl>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/dashboard/courses/${c.course.slug}/meetings`}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-ink-700 hover:border-brand-500"
                  >
                    Live meetings
                  </Link>
                  <Link
                    href={`/dashboard/mentor/courses/${c.course.slug}`}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-800"
                  >
                    Open workspace
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Booked 1-on-1 Student Sessions */}
      <section aria-labelledby="one-on-one-h">
        <div className="mb-3 flex items-baseline justify-between gap-2">
          <h2 id="one-on-one-h" className="font-display text-lg font-semibold text-ink-900">1-on-1 student sessions booked</h2>
          <p className="text-xs text-slate-500">{oneOnOneSessions.length} upcoming</p>
        </div>
        {oneOnOneSessions.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-paper p-5 text-sm text-slate-600">
            No upcoming 1-on-1 sessions booked by students yet.
          </div>
        ) : (
          <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-paper">
            {oneOnOneSessions.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
                <div>
                  <p className="font-semibold text-ink-900">
                    {s.title} {s.learner ? `· ${s.learner.firstName} ${s.learner.lastName}` : ""}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">
                    {s.course.title} · {formatDate(s.scheduledAt)} ·{" "}
                    {new Date(s.scheduledAt).getTime() > now
                      ? `Starts in ${formatCountdown(new Date(s.scheduledAt).getTime() - now)}`
                      : "Live now"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {s.meetingUrl && (
                    <a
                      href={s.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink-700"
                    >
                      Join 1-on-1
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={busyId === s.id}
                    onClick={() => void toggleShare(s)}
                    className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    {s.isLinkShared ? "Shared (click to hide)" : "Add / Share link"}
                  </button>
                </div>
                {linkDraftFor === s.id && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (linkDraftUrl.trim()) void toggleShare(s, linkDraftUrl.trim());
                    }}
                    className="mt-2 flex w-full flex-wrap items-center gap-2 border-t border-slate-200 pt-2"
                  >
                    <input
                      type="url"
                      required
                      value={linkDraftUrl}
                      onChange={(e) => setLinkDraftUrl(e.target.value)}
                      placeholder="https://meet..."
                      aria-label="Meeting join URL"
                      className="h-9 min-w-[14rem] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-xs outline-none focus:border-brand-600"
                    />
                    <button
                      type="submit"
                      disabled={busyId === s.id || !linkDraftUrl.trim()}
                      className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                    >
                      Save &amp; share
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkDraftFor(null)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600"
                    >
                      Cancel
                    </button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {acceptedUnassigned.map((a) => (
        <p key={a.id} role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <strong>{a.course.title}</strong>. Your application was accepted, but a teaching assignment is not active yet.
        </p>
      ))}

      <section aria-labelledby="apps-h">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="apps-h" className="font-display text-lg font-semibold text-ink-900">Application tracking</h2>
          <p className="text-xs text-slate-500">{apps.length} application{apps.length === 1 ? "" : "s"}</p>
        </div>
        {apps.length === 0 ? (
          <EmptyState
            title="No applications yet"
            description="Apply to teach a course and track its review status here."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200 bg-paper">
            {apps.map((a) => {
              const meta = APPLICATION_STATUS_META[a.status];
              const interviewMs = a.interviewAt ? new Date(a.interviewAt).getTime() - now : null;
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900">{a.course.title}</p>
                    <p className="mt-0.5 text-sm text-slate-500">
                      Applied {formatDate(a.createdAt, { dateStyle: "medium" })} ·{" "}
                      <span className={`font-semibold ${meta.tone}`}>{meta.label}</span>
                    </p>
                    {a.status === "INTERVIEW_SCHEDULED" && a.interviewAt && (
                      <p className="mt-1 text-xs font-medium text-indigo-700">
                        Admin Interview: {formatDate(a.interviewAt)}
                        {interviewMs !== null && interviewMs > 0 ? ` · Starts in ${formatCountdown(interviewMs)}` : " · Live / Completed"}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {a.status === "INTERVIEW_SCHEDULED" && a.interviewUrl && (
                      <a
                        href={a.interviewUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-10 items-center rounded-lg bg-brand-700 px-3.5 text-xs font-semibold text-white hover:bg-brand-800"
                      >
                        Join admin interview
                      </a>
                    )}
                    <Link
                      href={`/dashboard/mentor/applications/${a.id}`}
                      className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-brand-800 transition hover:bg-brand-50"
                    >
                      Details
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

interface MyCoursesPayload {
  mentoring: MentoringRow[];
}
