"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import School from "@mui/icons-material/School";
import MenuBook from "@mui/icons-material/MenuBook";
import Videocam from "@mui/icons-material/Videocam";
import ArrowForward from "@mui/icons-material/ArrowForward";
import Handshake from "@mui/icons-material/Handshake";
import EmojiEvents from "@mui/icons-material/EmojiEvents";
import PlayArrow from "@mui/icons-material/PlayArrow";
import CheckCircle from "@mui/icons-material/CheckCircle";
import NotificationsNone from "@mui/icons-material/NotificationsNone";
import HowToVote from "@mui/icons-material/HowToVote";
import ChatBubbleOutlineOutlined from "@mui/icons-material/ChatBubbleOutlineOutlined";
import { apiGet } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { useAuth } from "./AuthProvider";
import type { DashboardData } from "@/lib/app-types";
import { formatDate, formatCountdown, formatPrice } from "@/lib/format";
import Skeleton from "@/components/ui/Skeleton";
import ErrorState from "@/components/ui/ErrorState";
import type { CourseListItem } from "@/lib/types";
import ProgressView from "./ProgressView";
import Spinner from "@/components/ui/Spinner";
import CourseCardLive from "@/components/landing/CourseCardLive";
import { cn } from "@/lib/cn";

function getGreeting(firstName?: string | null): string {
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return firstName ? `${timeGreeting}, ${firstName}` : `${timeGreeting}, Learner`;
}

function getApplicationMeta(status: string) {
  switch (status) {
    case "INTERVIEW_SCHEDULED":
      return {
        label: "Interview Scheduled",
        textColor: "text-[#025926]",
        desc: "Great news! Your application has advanced to the faculty evaluation interview. Our team is coordinating the calendar slot. Check your email or notifications for details.",
      };
    case "UNDER_REVIEW":
      return {
        label: "Under Review",
        textColor: "text-amber-800",
        desc: "A curriculum lead is reviewing your project portfolio and syllabus submission. Reviews typically complete within 2–3 business days.",
      };
    case "ACCEPTED":
      return {
        label: "Application Approved",
        textColor: "text-emerald-800",
        desc: "You are approved as a mentor! Your teaching workspace is ready for course management and student assignments.",
      };
    case "REJECTED":
      return {
        label: "Not Selected",
        textColor: "text-slate-600",
        desc: "Thank you for applying. While this application was not selected, you are invited to apply for other upcoming topics.",
      };
    case "SUBMITTED":
    default:
      return {
        label: "Application Submitted",
        textColor: "text-blue-800",
        desc: "Your mentor application is in our review queue. No further action is required from you right now.",
      };
  }
}

function DashboardSkeleton() {
  return (
    <div className="space-y-10" role="status" aria-live="polite">
      <span className="sr-only">Loading your dashboard…</span>
      <div className="rounded-3xl border border-rule/80 bg-paper p-6 sm:p-8">
        <Skeleton className="h-6 w-32 rounded-lg" />
        <Skeleton className="mt-4 h-10 w-72 sm:w-96" />
        <Skeleton className="mt-2 h-4 w-60" />
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 border-t border-rule/70 pt-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-rule bg-paper">
            <Skeleton className="aspect-[16/10] w-full rounded-none" />
            <div className="space-y-3 p-5">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-4 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardView() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [discover, setDiscover] = useState<CourseListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    setError(null);
    try {
      const [d, catalog] = await Promise.all([
        apiGet<DashboardData>("/dashboard"),
        apiGet<{ items: CourseListItem[] }>("/courses", { limit: 12, sort: "newest" }).catch(() => null),
      ]);
      setData(d);
      setDiscover(catalog?.items ?? []);
    } catch (err) {
      setError(describeError(err, "Could not load your dashboard."));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Ticks the live countdown for upcoming sessions — every second only when one is imminent.
  useEffect(() => {
    const list = data?.upcomingMeetings ?? [];
    if (list.length === 0) return;
    const windows = list.map((m) => {
      const start = new Date(m.scheduledAt).getTime();
      return { start, end: start + m.durationMin * 60_000 };
    });
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const tickNow = Date.now();
      setNow(tickNow);
      const next = windows.filter((w) => w.end > tickNow).sort((a, b) => a.start - b.start)[0];
      if (!next) return;
      timer = setTimeout(tick, next.start - tickNow <= 3_600_000 ? 1000 : 60_000);
    };
    timer = setTimeout(tick, 1000);
    return () => clearTimeout(timer);
  }, [data]);

  // Admins have their own home; the learner dashboard is not theirs.
  useEffect(() => {
    if (user?.role === "ADMIN") router.replace("/dashboard/admin");
  }, [user, router]);

  if (user?.role === "ADMIN") {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner label="Redirecting to Admin Dashboard..." />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <DashboardSkeleton />;

  const upcoming = data.upcomingMeetings[0];
  const unread = data.unreadNotifications;
  const unreadMessages = data.unreadMessages;
  const enrolledCount = data.learning.length;
  const explore = (discover ?? []).slice(0, 3);

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      {/* 1. Personalized Welcome & Pulse Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-rule bg-white p-6 sm:p-8 shadow-elev1">
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl lg:text-4xl">
              {getGreeting(user?.firstName)}
            </h1>
            <p className="mt-2 text-sm sm:text-base leading-relaxed text-ink-2">
              {enrolledCount > 0
                ? `You have ${enrolledCount} active course${enrolledCount > 1 ? "s" : ""} in progress. Continue building your capstones or check upcoming mentor sessions.`
                : "Explore mentor-led, project-driven courses in AI, software engineering, and creative technology."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/dashboard/courses"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#025926] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
            >
              <MenuBook sx={{ fontSize: 17 }} />
              Explore courses
            </Link>
            <Link
              href="/resources"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rule bg-white px-4 text-sm font-semibold text-ink shadow-2xs transition hover:bg-paper-2"
            >
              Learning paths
            </Link>
          </div>
        </div>

        {/* Quick Pulse Metrics Bar */}
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 border-t border-rule/70 pt-6">
          <Link
            href="/dashboard/my-learning"
            className="group flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs transition hover:border-brand-300 hover:bg-paper hover:shadow-xs"
          >
            <div className="flex items-center justify-between text-muted group-hover:text-[#025926]">
              <span className="text-xs font-medium">Enrolled Courses</span>
              <School sx={{ fontSize: 18 }} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-ink">{enrolledCount}</span>
              <span className="text-xs text-muted">Active</span>
            </div>
          </Link>

          <Link
            href="/dashboard/progress"
            className="group flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs transition hover:border-brand-300 hover:bg-paper hover:shadow-xs"
          >
            <div className="flex items-center justify-between text-muted group-hover:text-[#025926]">
              <span className="text-xs font-medium">Live Sessions</span>
              <Videocam sx={{ fontSize: 18 }} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-ink">
                {data.upcomingMeetings.length}
              </span>
              <span className="text-xs text-muted">Scheduled</span>
            </div>
          </Link>

          <Link
            href="/dashboard/mentor"
            className="group flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs transition hover:border-brand-300 hover:bg-paper hover:shadow-xs"
          >
            <div className="flex items-center justify-between text-muted group-hover:text-[#025926]">
              <span className="text-xs font-medium">Mentorship</span>
              <Handshake sx={{ fontSize: 18 }} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-ink">
                {data.applications.length > 0 ? data.applications.length : data.mentoring.length}
              </span>
              <span className="text-xs text-muted truncate">
                {data.applications.length > 0
                  ? "Applications"
                  : data.mentoring.length > 0
                    ? "Mentoring"
                    : "Become mentor"}
              </span>
            </div>
          </Link>

          <Link
            href="/dashboard/notifications"
            className="group flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs transition hover:border-brand-300 hover:bg-paper hover:shadow-xs"
          >
            <div className="flex items-center justify-between text-muted group-hover:text-[#025926]">
              <span className="text-xs font-medium">Updates</span>
              <NotificationsNone sx={{ fontSize: 18 }} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-bold text-ink">{unread}</span>
              <span className="text-xs text-muted">Unread</span>
            </div>
          </Link>
        </div>
      </section>

      {/* 2. Mentor Application Tracker */}
      {data.applications.length > 0 && (
        <section aria-labelledby="mentor-apps-heading" className="space-y-4">
          {data.applications.map((app) => {
            const meta = getApplicationMeta(app.status);
            return (
              <div
                key={app.id}
                className="relative rounded-2xl border border-rule bg-white p-5 sm:p-6 shadow-2xs"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={cn("font-semibold uppercase tracking-wider", meta.textColor)}>
                        {meta.label}
                      </span>
                      <span className="text-muted">·</span>
                      <span className="text-muted">
                        Applied {formatDate(app.createdAt)}
                      </span>
                    </div>
                    <h2 id="mentor-apps-heading" className="mt-1.5 font-display text-lg font-bold text-ink">
                      Mentor Application: {app.course.title}
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-ink-2 max-w-2xl leading-relaxed">
                      {meta.desc}
                    </p>
                  </div>

                  <Link
                    href={`/dashboard/mentor/applications/${app.id}`}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-rule bg-white px-4 text-xs sm:text-sm font-semibold text-ink shadow-2xs transition hover:border-brand-300 hover:text-[#025926]"
                  >
                    View application details
                    <ArrowForward sx={{ fontSize: 15 }} />
                  </Link>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* 3. Live Session Spotlight Alert */}
      {upcoming && (
        <section aria-labelledby="live-session-heading">
          <div className="relative rounded-2xl border border-rule bg-white p-5 sm:p-6 shadow-2xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-wider text-[#025926]">
                    Next Live Session
                  </span>
                  {new Date(upcoming.scheduledAt).getTime() > now && (
                    <>
                      <span className="text-muted">·</span>
                      <span className="font-medium text-muted">
                        Starts in {formatCountdown(new Date(upcoming.scheduledAt).getTime() - now)}
                      </span>
                    </>
                  )}
                </div>
                <h2 id="live-session-heading" className="mt-1.5 font-display text-lg font-bold text-ink">
                  {upcoming.title}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-muted">
                  {upcoming.course.title} · {formatDate(upcoming.scheduledAt)} · {upcoming.durationMin} min
                </p>
              </div>

              <a
                href={upcoming.meetingUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#025926] px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
              >
                <PlayArrow sx={{ fontSize: 18 }} />
                Join session now
              </a>
            </div>
          </div>
        </section>
      )}

      {/* More upcoming meetings if > 1 */}
      {data.upcomingMeetings.length > 1 && (
        <section>
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-ink">More upcoming sessions</h2>
            <Link
              href="/dashboard/my-learning"
              className="text-sm font-semibold text-[#025926] underline-offset-4 hover:underline"
            >
              Your courses
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {data.upcomingMeetings.slice(1, 5).map((m) => (
              <li
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rule bg-white p-4 shadow-2xs"
              >
                <div>
                  <p className="text-sm font-semibold text-ink">{m.title}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {m.course.title} · {formatDate(m.scheduledAt)} · {m.durationMin} min
                  </p>
                </div>
                <a
                  href={m.meetingUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#025926] hover:underline"
                >
                  Join
                  <ArrowForward sx={{ fontSize: 13 }} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 4. Continue Learning (Active courses or Kickstart Card) */}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold text-ink">Continue learning</h2>
            <p className="mt-1 text-sm text-muted">Pick up where you left off in an active course.</p>
          </div>
          <Link
            href="/dashboard/my-learning"
            className="text-sm font-semibold text-[#025926] underline-offset-4 hover:underline"
          >
            View all
          </Link>
        </div>

        {enrolledCount === 0 ? (
          <div className="overflow-hidden rounded-2xl border border-rule bg-white p-6 sm:p-8 shadow-elev1">
            <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-8">
                <h3 className="font-display text-xl sm:text-2xl font-bold text-ink">
                  Ready to build practical skills with 1-on-1 mentors?
                </h3>
                <p className="mt-2 text-sm sm:text-base leading-relaxed text-ink-2 max-w-2xl">
                  You are not enrolled in any courses yet. Choose from Technology &amp; Professional tracks or Alternate Arts—every cohort includes a dedicated 1-on-1 mentor, live doubt sessions, and hands-on projects.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-ink-2">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle sx={{ fontSize: 16, color: "#025926" }} />
                    Dual-Track Catalog
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle sx={{ fontSize: 16, color: "#025926" }} />
                    1-on-1 Mentor Support
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle sx={{ fontSize: 16, color: "#025926" }} />
                    Free Open Notes
                  </span>
                </div>

                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/dashboard/courses"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#025926] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
                  >
                    Browse Courses
                    <ArrowForward sx={{ fontSize: 15 }} />
                  </Link>
                  <Link
                    href="/resources"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rule bg-white px-4 text-sm font-semibold text-ink shadow-2xs transition hover:bg-paper-2"
                  >
                    Explore Free Tutorials
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-4 rounded-xl border border-rule bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Featured Courses
                </p>
                {explore.length > 0 ? (
                  <ul className="mt-3 divide-y divide-rule/70">
                    {explore.map((c) => (
                      <li key={c.id} className="py-2.5">
                        <Link
                          href={`/courses/${c.slug}`}
                          className="flex items-center justify-between gap-3 text-xs hover:text-[#025926]"
                        >
                          <span className="truncate font-semibold text-ink">{c.title}</span>
                          <span className="shrink-0 font-semibold text-[#025926]">
                            {formatPrice(c.pricePaise, c.currency)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    Explore open courses or vote on what we build next in Course Polls.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.learning.slice(0, 3).map((row) => (
              <li key={row.id} className="min-w-0">
                <CourseCardLive course={row.course} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4b. Teaching Workspaces (for dual-role Mentor + Learner users) */}
      {data.mentoring.length > 0 && (
        <section aria-labelledby="teaching-workspaces-heading">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="teaching-workspaces-heading" className="font-display text-2xl font-semibold text-ink">
                Your teaching workspaces
              </h2>
              <p className="mt-1 text-sm text-muted">
                Courses where you mentor learners, publish lessons, and host live sessions.
              </p>
            </div>
            <Link
              href="/dashboard/mentor"
              className="text-sm font-semibold text-[#025926] underline-offset-4 hover:underline"
            >
              Mentor hub
            </Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.mentoring.slice(0, 3).map((row) => {
              const learnerCount = row.course._count?.participants ?? 0;
              return (
                <li key={row.id}>
                  <Link
                    href={`/dashboard/mentor/courses/${row.course.slug}`}
                    className="group flex h-full flex-col justify-between rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300 hover:shadow-xs"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#025926]">Mentoring · {row.course.category}</p>
                      <h3 className="mt-1.5 font-display text-base font-semibold text-ink group-hover:text-[#025926]">
                        {row.course.title}
                      </h3>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-rule/70 pt-3 text-xs">
                      <span className="text-muted">
                        {learnerCount} active learner{learnerCount === 1 ? "" : "s"}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#025926]">
                        Open workspace
                        <ArrowForward sx={{ fontSize: 13 }} aria-hidden />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 5. Explore Courses */}
      {explore.length > 0 && (
        <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-ink">Explore courses</h2>
              <p className="mt-1 text-sm text-muted">Recent courses in the catalogue.</p>
            </div>
            <Link
              href="/dashboard/courses"
              className="text-sm font-semibold text-[#025926] underline-offset-4 hover:underline"
            >
              View all
            </Link>
          </div>

          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {explore.map((c) => (
              <li key={c.id} className="min-w-0">
                <CourseCardLive course={c} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 6. Learning Progress & Milestone Tracker */}
      <section aria-labelledby="progress-h">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <h2 id="progress-h" className="font-display text-2xl font-semibold text-ink">
              Your progress
            </h2>
            <p className="mt-1 text-sm text-muted">Track topics completed, milestone checkpoints, and certificates.</p>
          </div>
          <Link
            href="/dashboard/progress"
            className="text-sm font-semibold text-[#025926] underline-offset-4 hover:underline"
          >
            Details
          </Link>
        </div>

        {enrolledCount === 0 ? (
          <div className="rounded-2xl border border-rule bg-white p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-4">
                <span className="mt-1 text-amber-700">
                  <EmojiEvents sx={{ fontSize: 24 }} />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-ink">
                    Progress & Certification Tracker
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-muted max-w-xl">
                    Once enrolled, your real-time lesson progress, chapter milestones, mentor evaluations,
                    and verified course certificates will appear here.
                  </p>
                </div>
              </div>
              <Link
                href="/dashboard/courses"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rule bg-white px-4 text-xs font-semibold text-ink transition hover:border-brand-300 hover:text-[#025926]"
              >
                Enroll to start tracking
                <ArrowForward sx={{ fontSize: 13 }} />
              </Link>
            </div>
          </div>
        ) : (
          <ProgressView compact />
        )}
      </section>

      {/* 7. Quick Launchpad & Community Shortcuts */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/dashboard/messages"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300 hover:shadow-xs"
        >
          <div className="flex items-center justify-between text-[#025926]">
            <ChatBubbleOutlineOutlined fontSize="small" />
            {unreadMessages > 0 && (
              <span className="rounded-full bg-[#025926] px-2 py-0.5 text-[11px] font-semibold text-white">
                {unreadMessages} unread
              </span>
            )}
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-[#025926]">
            1-on-1 Messages
          </h3>
          <p className="mt-1 text-xs text-muted leading-relaxed">
            Chat directly with your course mentors or learners in private course threads.
          </p>
        </Link>

        <Link
          href="/dashboard/community"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300 hover:shadow-xs"
        >
          <div className="text-[#025926]">
            <HowToVote fontSize="small" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-[#025926]">
            Community &amp; Voting
          </h3>
          <p className="mt-1 text-xs text-muted leading-relaxed">
            Vote on upcoming courses, pitch new topics, and explore personalized recommendations.
          </p>
        </Link>

        <Link
          href="/resources"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300 hover:shadow-xs"
        >
          <div className="text-[#025926]">
            <MenuBook fontSize="small" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-[#025926]">
            Free Resources &amp; Tutorials
          </h3>
          <p className="mt-1 text-xs text-muted leading-relaxed">
            Curated reading guides, code templates, and cheat sheets open to everyone.
          </p>
        </Link>

        <Link
          href="/dashboard/mentor"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300 hover:shadow-xs"
        >
          <div className="text-[#025926]">
            <Handshake fontSize="small" />
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-[#025926]">
            Mentor &amp; Teaching Hub
          </h3>
          <p className="mt-1 text-xs text-muted leading-relaxed">
            Anyone with skill can apply to mentor learners, publish lessons, and earn teaching income.
          </p>
        </Link>
      </section>
    </div>
  );
}
