"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCourseRoadmap } from "./useCourseRoadmap";
import { apiGet, apiPost, apiDelete } from "@/lib/api";
import type { ChatPeer, CourseAnnouncementRow } from "@/lib/app-types";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import LessonWorkbench from "./LessonWorkbench";
import MentorCourseStudio from "./MentorCourseStudio";
import CourseAnalyticsView from "./CourseAnalytics";
import ChatView from "./ChatView";
import Button, { buttonClass } from "@/components/ui/Button";

export default function TeachingWorkspace({ slug }: { slug: string }) {
  const [studioMode, setStudioMode] = useState<"studio" | "classic">("studio");
  const { detail, roadmap, loading, error, reload } = useCourseRoadmap(slug);
  const [roster, setRoster] = useState<ChatPeer[] | null>(null);
  const [announcements, setAnnouncements] = useState<CourseAnnouncementRow[]>([]);
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annBusy, setAnnBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    apiGet<{ learners: { user: ChatPeer }[] }>(`/courses/${slug}/learners`)
      .then((d) => { if (alive) setRoster(d.learners.map((l) => l.user)); })
      .catch(() => { if (alive) setRoster([]); });
    return () => { alive = false; };
  }, [slug]);

  useEffect(() => {
    if (!detail?.course.id) return;
    let alive = true;
    apiGet<{ announcements: CourseAnnouncementRow[] }>(`/courses/${detail.course.id}/announcements`)
      .then((d) => { if (alive) setAnnouncements(d.announcements ?? []); })
      .catch(() => { if (alive) setAnnouncements([]); });
    return () => { alive = false; };
  }, [detail?.course.id]);

  async function publishAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!detail?.course.id || annBusy) return;
    if (annTitle.trim().length < 2 || annBody.trim().length < 3) {
      notifyError("Provide both a short title and message for learners.");
      return;
    }
    setAnnBusy(true);
    try {
      const res = await apiPost<{ announcement: CourseAnnouncementRow }>(
        `/courses/${detail.course.id}/announcements`,
        { title: annTitle.trim(), body: annBody.trim() },
      );
      setAnnouncements((cur) => [res.announcement, ...cur]);
      setAnnTitle("");
      setAnnBody("");
      notifySuccess("Announcement sent to course learners.");
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not send announcement.");
    } finally {
      setAnnBusy(false);
    }
  }

  async function removeAnnouncement(id: string) {
    try {
      await apiDelete(`/announcements/${id}`);
      setAnnouncements((cur) => cur.filter((a) => a.id !== id));
      notifySuccess("Announcement removed.");
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not remove announcement.");
    }
  }

  if (loading) return <Spinner label="Loading workspace…" />;
  if (error) return <ErrorState message={error} onRetry={() => void reload()} />;
  if (!detail) return null;

  if (!detail.access.isStaff) {
    return (
      <EmptyState
        title="Not authorized"
        description="You don't have teaching access to this course."
        action={
          <Link href="/dashboard/mentor" className={buttonClass("secondary", "sm")}>
            Back to mentor area
          </Link>
        }
      />
    );
  }

  const course = detail.course;

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
      <nav aria-label="Breadcrumb" className="text-xs font-medium text-slate-500">
        <Link href="/dashboard/mentor" className="hover:text-ink-700">
          Mentor
        </Link>
        <span aria-hidden> / </span>
        <span aria-current="page" className="text-ink-800">{course.title}</span>
      </nav>

      <header className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink-900">{course.title}</h1>
          <p className="mt-1 text-sm text-slate-600">{course.category}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setStudioMode("studio")}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${studioMode === "studio" ? "bg-brand-600 text-white" : "text-slate-600"}`}
            >
              Course Studio
            </button>
            <button
              type="button"
              onClick={() => setStudioMode("classic")}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${studioMode === "classic" ? "bg-brand-600 text-white" : "text-slate-600"}`}
            >
              Quick Workbench
            </button>
          </div>
          <span className="inline-flex w-fit items-center rounded bg-paper-2 px-2.5 py-1 text-xs font-semibold capitalize text-ink-700">
            {course.status.toLowerCase()}
          </span>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <details className="group rounded-lg border border-slate-200 bg-paper">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 sm:px-5">
              <span className="font-display text-lg font-semibold text-ink-900">
                Course announcements ({announcements.length})
              </span>
              <span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span>
            </summary>
            <div className="space-y-4 border-t border-slate-200 p-4 sm:p-5">
              <form onSubmit={(e) => void publishAnnouncement(e)} className="space-y-3">
                <input
                  type="text"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Announcement headline"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-brand-600"
                />
                <textarea
                  rows={2}
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Message for enrolled learners..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-600"
                />
                <Button type="submit" size="sm" loading={annBusy}>
                  Post announcement
                </Button>
              </form>
              {announcements.length > 0 && (
                <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                  {announcements.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 p-3.5 text-sm">
                      <div>
                        <p className="font-semibold text-ink-900">{a.title}</p>
                        <p className="mt-0.5 text-slate-600">{a.body}</p>
                        <p className="mt-1 text-xs text-slate-400">{formatDate(a.createdAt)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeAnnouncement(a.id)}
                        className="shrink-0 text-xs font-semibold text-red-600 hover:underline"
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>

          <details className="group rounded-lg border border-slate-200 bg-paper">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 sm:px-5">
              <span className="font-display text-lg font-semibold text-ink-900">Student analytics</span>
              <span aria-hidden className="text-slate-400 transition group-open:rotate-180">▾</span>
            </summary>
            <div className="border-t border-slate-200 p-4 sm:p-5">
              <CourseAnalyticsView slug={course.slug} />
            </div>
          </details>

          {studioMode === "studio" ? (
            <section aria-label="Course creation studio" className="min-w-0">
              <MentorCourseStudio courseId={course.id} />
            </section>
          ) : roadmap ? (
            <section aria-label="Teaching tasks" className="min-w-0 rounded-lg border border-slate-200 bg-paper">
              <div className="border-b border-slate-200 px-4 py-3 sm:px-5">
                <h2 className="mt-0.5 font-display text-lg font-semibold text-ink-900">Lessons and roadmap</h2>
              </div>
              <div className="min-w-0 p-3 sm:p-5">
                <LessonWorkbench courseId={course.id} roadmap={roadmap} onChanged={() => void reload()} />
              </div>
            </section>
          ) : (
            <EmptyState title="No roadmap" description="This course has no curriculum yet." />
          )}
        </div>

        <aside
          aria-label="Messages"
          className={cn("flex min-w-0 flex-col gap-3 lg:sticky lg:top-6 lg:self-start")}
        >
          <div>
            <h2 className="mt-0.5 font-display text-lg font-semibold text-ink-900">Messages</h2>
          </div>
          <div className="min-w-0 rounded-lg border border-slate-200 bg-paper p-3">
            <ChatView courseId={course.id} title={course.title} compact roster={roster ?? undefined} />
          </div>
        </aside>
      </div>
    </div>
  );
}
