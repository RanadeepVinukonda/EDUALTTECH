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
import NotificationsNone from "@mui/icons-material/NotificationsNone";
import CampaignOutlined from "@mui/icons-material/CampaignOutlined";
import ChatBubbleOutlineOutlined from "@mui/icons-material/ChatBubbleOutlineOutlined";
import Close from "@mui/icons-material/Close";
import Send from "@mui/icons-material/Send";
import { apiGet, apiPatch, apiPost } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { useAuth } from "./AuthProvider";
import type { ChatMessage, DashboardConversationRow, DashboardData, MeetingRow } from "@/lib/app-types";
import { formatDate, formatCountdown } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import Skeleton from "@/components/ui/Skeleton";
import ErrorState from "@/components/ui/ErrorState";
import type { CourseListItem } from "@/lib/types";
import ProgressView from "./ProgressView";
import ExploreCoursesEmptyState from "./ExploreCoursesEmptyState";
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
        textColor: "text-accent",
        desc: "Your mentor interview is scheduled by Admin. Join using the meeting link below when the countdown completes.",
      };
    case "ACCEPTED":
      return {
        label: "Accepted",
        textColor: "text-success",
        desc: "You are approved as a mentor! Your teaching workspace is ready for courses and live sessions.",
      };
    case "REJECTED":
      return {
        label: "Not Selected",
        textColor: "text-slate-600",
        desc: "Thank you for applying. While this application was not selected, you can apply to other courses anytime.",
      };
    case "SUBMITTED":
    case "UNDER_REVIEW":
    default:
      return {
        label: "In Review",
        textColor: "text-amber-800",
        desc: "Your mentor application and resume are In Review with Admin.",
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
        <div className="mt-8 grid grid-cols-2 gap-3 border-t border-rule/70 pt-6 sm:grid-cols-4 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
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
  const [roleMode, setRoleMode] = useState<"seeker" | "mentor">("seeker");

  // Inline toggleable Mentor Chat drawer right on dashboard
  const [chatOpen, setChatOpen] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);

  // Quick 1-on-1 Session booking state (Seeker)
  const [bookingCourseId, setBookingCourseId] = useState("");
  const [bookingTitle, setBookingTitle] = useState("");
  const [bookingAt, setBookingAt] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);

  // Mentor quick link-share state
  const [sharingMeetingId, setSharingMeetingId] = useState<string | null>(null);
  const [linkDraftFor, setLinkDraftFor] = useState<string | null>(null);
  const [linkDraftUrl, setLinkDraftUrl] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const [d, catalog] = await Promise.all([
        apiGet<DashboardData>("/dashboard"),
        apiGet<{ items: CourseListItem[] }>("/courses", { limit: 12, sort: "newest" }).catch(() => null),
      ]);
      setData(d);
      setDiscover(catalog?.items ?? []);
      if (d.conversations.length > 0) {
        setActiveConvId((cur) => cur ?? d.conversations[0].id);
      }
      const firstWithMentor = d.learning.find((l) => Boolean(l.mentorUserId));
      if (firstWithMentor) {
        setBookingCourseId((cur) => cur || firstWithMentor.courseId);
      }
    } catch (err) {
      setError(describeError(err, "Could not load your dashboard."));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const list = data?.upcomingMeetings ?? [];
    const appInterviews = (data?.applications ?? [])
      .filter((a) => a.status === "INTERVIEW_SCHEDULED" && a.interviewAt)
      .map((a) => ({ scheduledAt: a.interviewAt as string, durationMin: 60 }));
    const windows = [...list, ...appInterviews].map((m) => {
      const start = new Date(m.scheduledAt).getTime();
      return { start, end: start + m.durationMin * 60_000 };
    });
    if (windows.length === 0) return;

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

  useEffect(() => {
    if (!chatOpen || !activeConvId) return;
    let alive = true;
    setMessagesLoading(true);
    apiGet<{ messages: ChatMessage[] }>(`/chat/conversations/${activeConvId}/messages`, { limit: 30 })
      .then((res) => {
        if (alive) setMessages(res.messages ?? []);
      })
      .catch(() => {
        if (alive) setMessages([]);
      })
      .finally(() => {
        if (alive) setMessagesLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [chatOpen, activeConvId]);

  useEffect(() => {
    if (user?.role === "ADMIN") router.replace("/dashboard/admin");
  }, [user, router]);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeConvId || !replyText.trim() || replyBusy) return;
    setReplyBusy(true);
    try {
      const res = await apiPost<{ message: ChatMessage }>(`/chat/conversations/${activeConvId}/messages`, {
        body: replyText.trim(),
      });
      setMessages((cur) => [...cur, res.message]);
      setReplyText("");
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setReplyBusy(false);
    }
  }

  async function startChatWithMentor(courseId: string) {
    try {
      const res = await apiPost<{ conversation: DashboardConversationRow }>("/chat/conversations", { courseId });
      await load();
      setActiveConvId(res.conversation.id);
      setChatOpen(true);
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not open chat with mentor.");
    }
  }

  async function bookOneOnOne(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingCourseId || bookingTitle.trim().length < 2 || !bookingAt || bookingBusy) {
      notifyError("Select a course, topic, and preferred date & time.");
      return;
    }
    setBookingBusy(true);
    try {
      await apiPost(`/courses/${bookingCourseId}/meetings/one-on-one`, {
        title: bookingTitle.trim(),
        scheduledAt: new Date(bookingAt).toISOString(),
        durationMin: 30,
      });
      notifySuccess("1-on-1 mentorship session booked.");
      setBookingTitle("");
      setBookingAt("");
      await load();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not book 1-on-1 session.");
    } finally {
      setBookingBusy(false);
    }
  }

  async function toggleShareMeetingLink(m: MeetingRow, overrideUrl?: string) {
    const urlToUse = (overrideUrl ?? m.meetingUrl ?? "").trim();
    if (!m.isLinkShared && !urlToUse) {
      setLinkDraftFor(m.id);
      setLinkDraftUrl("");
      return;
    }
    setSharingMeetingId(m.id);
    try {
      await apiPatch(`/meetings/${m.id}`, {
        meetingUrl: urlToUse,
        isLinkShared: !m.isLinkShared,
      });
      setLinkDraftFor(null);
      setLinkDraftUrl("");
      notifySuccess(!m.isLinkShared ? "Meeting link shared with learners." : "Meeting link hidden.");
      await load();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not update session link.");
    } finally {
      setSharingMeetingId(null);
    }
  }

  if (user?.role === "ADMIN") {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner label="Redirecting to Admin Dashboard..." />
      </div>
    );
  }
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!data) return <DashboardSkeleton />;

  const mentoringCourseIds = new Set(data.mentoring.map((m) => m.courseId));
  const seekerMeetings = data.upcomingMeetings.filter((m) => !mentoringCourseIds.has(m.courseId) || data.learning.some((l) => l.courseId === m.courseId));
  const mentorMeetings = data.upcomingMeetings.filter((m) => mentoringCourseIds.has(m.courseId));
  const mentorOneOnOne = data.oneOnOneSessions.filter((m) => mentoringCourseIds.has(m.courseId));
  const seekerNext = seekerMeetings[0] ?? null;
  const mentorNext = mentorMeetings[0] ?? null;

  const enrolledCount = data.learning.length;
  const unread = data.unreadNotifications;
  const explore = (discover ?? []).slice(0, 3);
  const enrolledWithMentor = data.learning.filter((l) => Boolean(l.mentorUserId));
  const activeConversation = data.conversations.find((c) => c.id === activeConvId) ?? data.conversations[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      {/* Header + Seeker / Mentor Role Switcher */}
      <section className="relative overflow-hidden rounded-3xl border border-rule bg-white p-6 shadow-elev1 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl lg:text-4xl">
              {getGreeting(user?.firstName)}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2 sm:text-base">
              Switch between your Seeker learning workspace and Mentor teaching workspace anytime.
            </p>
          </div>

          {/* Separate Seeker & Mentor Switcher */}
          <div
            role="tablist"
            aria-label="Dashboard mode"
            className="grid w-full grid-cols-2 rounded-2xl border border-rule bg-paper-2 p-1 sm:inline-flex sm:w-auto sm:shrink-0 sm:p-1.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={roleMode === "seeker"}
              onClick={() => setRoleMode("seeker")}
              className={cn(
                "cursor-pointer truncate rounded-xl px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm",
                roleMode === "seeker" ? "bg-brand-700 text-white shadow-xs" : "text-ink-2 hover:text-ink",
              )}
            >
              Seeker ({enrolledCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={roleMode === "mentor"}
              onClick={() => setRoleMode("mentor")}
              className={cn(
                "cursor-pointer truncate rounded-xl px-3 py-2 text-xs font-semibold transition sm:px-4 sm:text-sm",
                roleMode === "mentor" ? "bg-ink-900 text-white shadow-xs" : "text-ink-2 hover:text-ink",
              )}
            >
              Mentor ({data.mentoring.length})
            </button>
          </div>
        </div>

        {/* Pulse Metrics */}
        {roleMode === "seeker" ? (
          <div className="mt-7 grid grid-cols-2 gap-3 border-t border-rule/70 pt-6 sm:grid-cols-4 sm:gap-4">
            <Link
              href="/dashboard/my-learning"
              className="group flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs transition hover:border-brand-300 hover:bg-paper"
            >
              <div className="flex items-center justify-between text-muted group-hover:text-accent">
                <span className="text-xs font-medium">Courses Enrolled</span>
                <School sx={{ fontSize: 18 }} />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-ink">{enrolledCount}</span>
                <span className="text-xs text-muted">Active</span>
              </div>
            </Link>

            <div className="flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs">
              <div className="flex items-center justify-between text-muted">
                <span className="text-xs font-medium">Next Class</span>
                <Videocam sx={{ fontSize: 18 }} />
              </div>
              <div className="mt-2">
                {seekerNext ? (
                  <p className="font-display text-lg font-bold text-ink">
                    {new Date(seekerNext.scheduledAt).getTime() > now
                      ? formatCountdown(new Date(seekerNext.scheduledAt).getTime() - now)
                      : "Live"}
                  </p>
                ) : (
                  <p className="font-display text-lg font-bold text-ink">None</p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setChatOpen((v) => !v)}
              aria-expanded={chatOpen}
              className="group flex cursor-pointer flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 text-left shadow-2xs transition hover:border-brand-400 hover:bg-brand-50/40"
            >
              <div className="flex items-center justify-between text-muted group-hover:text-accent">
                <span className="text-xs font-medium">Mentors Chatted</span>
                <ChatBubbleOutlineOutlined sx={{ fontSize: 18 }} />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="font-display text-2xl font-bold text-ink">{data.chattedMentorsCount}</span>
                <span className="text-xs font-semibold text-brand-700">
                  {chatOpen ? "Hide chats" : "Toggle chat"}
                </span>
              </div>
            </button>

            <Link
              href="/dashboard/notifications"
              className="group flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 shadow-2xs transition hover:border-brand-300 hover:bg-paper"
            >
              <div className="flex items-center justify-between text-muted group-hover:text-accent">
                <span className="text-xs font-medium">Updates</span>
                <NotificationsNone sx={{ fontSize: 18 }} />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="font-display text-2xl font-bold text-ink">{unread}</span>
                <span className="text-xs text-muted">Unread</span>
              </div>
            </Link>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-2 gap-3 border-t border-rule/70 pt-6 sm:grid-cols-4 sm:gap-4">
            <div className="flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4">
              <span className="text-xs font-medium text-muted">Courses Teaching</span>
              <span className="mt-2 font-display text-2xl font-bold text-ink">{data.mentoring.length}</span>
            </div>
            <div className="flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4">
              <span className="text-xs font-medium text-muted">1-on-1 Sessions Booked</span>
              <span className="mt-2 font-display text-2xl font-bold text-ink">{mentorOneOnOne.length}</span>
            </div>
            <div className="flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4">
              <span className="text-xs font-medium text-muted">Applications</span>
              <span className="mt-2 font-display text-2xl font-bold text-ink">{data.applications.length}</span>
            </div>
            <Link
              href="/dashboard/mentor"
              className="flex flex-col justify-between rounded-2xl border border-rule bg-paper-2/60 p-4 transition hover:border-brand-300 hover:bg-paper"
            >
              <span className="text-xs font-medium text-muted">Full Mentor Hub</span>
              <span className="mt-2 inline-flex items-center gap-1 font-display text-sm font-bold text-brand-700">
                Open hub <ArrowForward sx={{ fontSize: 15 }} />
              </span>
            </Link>
          </div>
        )}
      </section>

      {/* ==================== SEEKER WORKSPACE ==================== */}
      {roleMode === "seeker" && (
        <>
          {/* Inline Toggleable Mentor Chats Drawer */}
          {chatOpen && (
            <section aria-label="Mentor chats" className="rounded-2xl border border-brand-200 bg-white p-5 shadow-elev1 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">
                    Mentor Chats ({data.chattedMentorsCount} mentor{data.chattedMentorsCount === 1 ? "" : "s"})
                  </h2>
                  <p className="text-xs text-muted">Direct threads and replies with your course mentors.</p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href="/dashboard/messages" className="text-xs font-semibold text-brand-700 hover:underline">
                    Full inbox
                  </Link>
                  <button
                    type="button"
                    onClick={() => setChatOpen(false)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rule text-ink-2 hover:bg-paper-2"
                    aria-label="Close mentor chats"
                  >
                    <Close fontSize="small" />
                  </button>
                </div>
              </div>

              {enrolledWithMentor.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">Start / open mentor thread:</span>
                  {enrolledWithMentor.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => void startChatWithMentor(row.courseId)}
                      className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 hover:bg-brand-100"
                    >
                      {row.mentor ? `${row.mentor.firstName} (${row.course.title})` : row.course.title}
                    </button>
                  ))}
                </div>
              )}

              {data.conversations.length === 0 ? (
                <p className="mt-4 text-sm text-muted">
                  No mentor conversations yet. Enroll in a course with a mentor and click a mentor badge above to start chatting.
                </p>
              ) : (
                <div className="mt-4 grid gap-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
                  <ul className="divide-y divide-rule overflow-hidden rounded-xl border border-rule bg-paper">
                    {data.conversations.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => setActiveConvId(c.id)}
                          className={cn(
                            "w-full px-3.5 py-3 text-left transition",
                            activeConversation?.id === c.id ? "bg-brand-50" : "hover:bg-paper-2",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-ink">
                              {c.mentor.firstName} {c.mentor.lastName}
                            </span>
                            {c.unreadCount > 0 && (
                              <span className="rounded-full bg-brand-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {c.unreadCount}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted">{c.course.title}</p>
                        </button>
                      </li>
                    ))}
                  </ul>

                  {activeConversation && (
                    <div className="flex flex-col justify-between rounded-xl border border-rule bg-paper p-4">
                      <div className="max-h-60 space-y-2.5 overflow-y-auto pr-1">
                        {messagesLoading ? (
                          <p className="text-xs text-muted">Loading messages…</p>
                        ) : messages.length === 0 ? (
                          <p className="text-xs text-muted">No replies yet. Send a message below.</p>
                        ) : (
                          messages.map((m) => {
                            const mine = m.senderId === user?.id;
                            return (
                              <div
                                key={m.id}
                                className={cn(
                                  "max-w-[85%] rounded-xl px-3.5 py-2 text-xs sm:text-sm",
                                  mine
                                    ? "ml-auto bg-brand-700 text-white"
                                    : "border border-rule bg-white text-ink",
                                )}
                              >
                                <p>{m.body}</p>
                              </div>
                            );
                          })
                        )}
                      </div>
                      <form onSubmit={(e) => void sendReply(e)} className="mt-3 flex gap-2 border-t border-rule pt-3">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a reply to your mentor..."
                          className="h-10 flex-1 rounded-xl border border-rule bg-white px-3 text-sm text-ink focus:border-brand-600 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={replyBusy || !replyText.trim()}
                          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                        >
                          <Send sx={{ fontSize: 15 }} /> Reply
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Seeker Next Scheduled Class — Link Appears Only When Mentor Shares It */}
          {seekerNext && (
            <section aria-labelledby="live-session-heading">
              <div className="rounded-2xl border border-rule bg-white p-5 shadow-2xs sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold uppercase tracking-wider text-accent">
                        Next Scheduled Class
                      </span>
                      {new Date(seekerNext.scheduledAt).getTime() > now && (
                        <>
                          <span className="text-muted">·</span>
                          <span className="font-semibold text-ink">
                            Starts in {formatCountdown(new Date(seekerNext.scheduledAt).getTime() - now)}
                          </span>
                        </>
                      )}
                    </div>
                    <h2 id="live-session-heading" className="mt-1.5 font-display text-lg font-bold text-ink">
                      {seekerNext.title}
                    </h2>
                    <p className="mt-1 text-xs text-muted sm:text-sm">
                      {seekerNext.course.title} · {formatDate(seekerNext.scheduledAt)} · {seekerNext.durationMin} min
                    </p>
                  </div>

                  {seekerNext.meetingUrl ? (
                    <a
                      href={seekerNext.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
                    >
                      <PlayArrow sx={{ fontSize: 18 }} />
                      Join session now
                    </a>
                  ) : (
                    <span className="inline-flex h-11 shrink-0 items-center rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 text-xs font-semibold text-amber-900">
                      Link will appear once mentor shares it
                    </span>
                  )}
                </div>
              </div>
              {linkDraftFor === mentorNext.id && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (linkDraftUrl.trim()) void toggleShareMeetingLink(mentorNext, linkDraftUrl.trim());
                  }}
                  className="mt-3 flex flex-wrap items-center gap-2 border-t border-rule pt-3"
                >
                  <input
                    type="url"
                    required
                    value={linkDraftUrl}
                    onChange={(e) => setLinkDraftUrl(e.target.value)}
                    placeholder="https://meet..."
                    aria-label="Session meeting URL"
                    className="h-9 min-w-[14rem] flex-1 rounded-lg border border-rule bg-paper px-3 text-xs outline-none focus:border-brand-600"
                  />
                  <button
                    type="submit"
                    disabled={sharingMeetingId === mentorNext.id || !linkDraftUrl.trim()}
                    className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                  >
                    Save &amp; share
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkDraftFor(null)}
                    className="rounded-lg border border-rule px-3 py-1.5 text-xs font-semibold text-muted"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Mentor Announcements */}
          <section aria-labelledby="announcements-heading">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CampaignOutlined className="text-brand-700" fontSize="small" />
                <h2 id="announcements-heading" className="font-display text-xl font-semibold text-ink">
                  Announcements from mentors
                </h2>
              </div>
            </div>
            {data.announcements.length === 0 ? (
              <div className="rounded-2xl border border-rule bg-white p-5 text-sm text-muted">
                No mentor announcements yet. Course updates and reminders from your mentors will appear here.
              </div>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {data.announcements.slice(0, 6).map((a) => (
                  <li key={a.id} className="rounded-2xl border border-rule bg-white p-5 shadow-2xs">
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="font-semibold text-brand-700">{a.course.title}</span>
                      <span>{formatDate(a.createdAt)}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-base font-semibold text-ink">{a.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-ink-2">{a.body}</p>
                    <p className="mt-2 text-xs text-muted">
                      Posted by {a.author.firstName} {a.author.lastName}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Enrolled Courses OR Newly Joined "Explore It" */}
          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">
                  {enrolledCount > 0 ? "Your courses & progress" : "Explore courses"}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {enrolledCount > 0
                    ? "Track your active courses and jump back into lessons."
                    : "You haven't joined any course yet — explore our Education and Alternate Skill tracks."}
                </p>
              </div>
              <Link href="/dashboard/courses" className="text-sm font-semibold text-accent hover:underline">
                Browse all courses
              </Link>
            </div>

            {enrolledCount === 0 ? (
              <ExploreCoursesEmptyState mode="seeker" courses={explore} />
            ) : (
              <div className="space-y-6">
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {data.learning.slice(0, 6).map((row) => (
                    <li key={row.id} className="min-w-0">
                      <CourseCardLive course={row.course} />
                    </li>
                  ))}
                </ul>
                <ProgressView compact />

                {/* Book 1-on-1 Session with Assigned Mentor */}
                {enrolledWithMentor.length > 0 && (
                  <div className="rounded-2xl border border-rule bg-white p-5 shadow-2xs sm:p-6">
                    <h3 className="font-display text-lg font-semibold text-ink">Book a 1-on-1 mentor session</h3>
                    <p className="mt-1 text-xs text-muted">
                      Schedule a private 30-minute doubt-clearing session with your course mentor.
                    </p>
                    <form onSubmit={(e) => void bookOneOnOne(e)} className="mt-4 grid gap-3 sm:grid-cols-4">
                      <select
                        value={bookingCourseId}
                        onChange={(e) => setBookingCourseId(e.target.value)}
                        aria-label="Select course"
                        className="h-10 rounded-xl border border-rule bg-paper px-3 text-sm text-ink"
                      >
                        {enrolledWithMentor.map((row) => (
                          <option key={row.courseId} value={row.courseId}>
                            {row.course.title}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={bookingTitle}
                        onChange={(e) => setBookingTitle(e.target.value)}
                        placeholder="Topic to discuss"
                        className="h-10 rounded-xl border border-rule bg-paper px-3 text-sm text-ink"
                      />
                      <input
                        type="datetime-local"
                        value={bookingAt}
                        onChange={(e) => setBookingAt(e.target.value)}
                        aria-label="Preferred date and time"
                        className="h-10 rounded-xl border border-rule bg-paper px-3 text-sm text-ink"
                      />
                      <button
                        type="submit"
                        disabled={bookingBusy}
                        className="h-10 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                      >
                        {bookingBusy ? "Booking…" : "Book 1-on-1"}
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* ==================== MENTOR WORKSPACE ==================== */}
      {roleMode === "mentor" && (
        <div className="space-y-8">
          {/* Next Teaching Session + Countdown + Share Toggle */}
          {mentorNext && (
            <section className="rounded-2xl border border-brand-200 bg-white p-5 shadow-2xs sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                    Next Teaching Session ·{" "}
                    {new Date(mentorNext.scheduledAt).getTime() > now
                      ? `Starts in ${formatCountdown(new Date(mentorNext.scheduledAt).getTime() - now)}`
                      : "Live now"}
                  </p>
                  <h2 className="mt-1 font-display text-lg font-bold text-ink">{mentorNext.title}</h2>
                  <p className="mt-1 text-xs text-muted">
                    {mentorNext.course.title} · {formatDate(mentorNext.scheduledAt)} · {mentorNext.durationMin} min
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {mentorNext.meetingUrl && (
                    <a
                      href={mentorNext.meetingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-white"
                    >
                      <PlayArrow sx={{ fontSize: 16 }} /> Open class
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={sharingMeetingId === mentorNext.id}
                    onClick={() => void toggleShareMeetingLink(mentorNext)}
                    className="inline-flex h-10 items-center rounded-xl border border-rule bg-paper px-4 text-xs font-semibold text-ink hover:border-brand-400"
                  >
                    {mentorNext.isLinkShared ? "Hide link" : "Share link with students"}
                  </button>
                </div>
              </div>
              {linkDraftFor === mentorNext.id && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (linkDraftUrl.trim()) void toggleShareMeetingLink(mentorNext, linkDraftUrl.trim());
                  }}
                  className="mt-3 flex flex-wrap items-center gap-2 border-t border-rule pt-3"
                >
                  <input
                    type="url"
                    required
                    value={linkDraftUrl}
                    onChange={(e) => setLinkDraftUrl(e.target.value)}
                    placeholder="https://meet..."
                    aria-label="Session meeting URL"
                    className="h-9 min-w-[14rem] flex-1 rounded-lg border border-rule bg-paper px-3 text-xs outline-none focus:border-brand-600"
                  />
                  <button
                    type="submit"
                    disabled={sharingMeetingId === mentorNext.id || !linkDraftUrl.trim()}
                    className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                  >
                    Save &amp; share
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkDraftFor(null)}
                    className="rounded-lg border border-rule px-3 py-1.5 text-xs font-semibold text-muted"
                  >
                    Cancel
                  </button>
                </form>
              )}
            </section>
          )}

          {/* Courses Teaching */}
          <section>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-semibold text-ink">
                  {data.mentoring.length > 0
                    ? `Courses teaching (${data.mentoring.length})`
                    : "Explore courses to mentor"}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {data.mentoring.length > 0
                    ? "Manage your active cohorts, live sessions, and student discussions."
                    : "You haven't started mentoring a course yet — explore our Education and Alternate Skill tracks."}
                </p>
              </div>
              <Link href="/dashboard/mentor" className="text-sm font-semibold text-accent hover:underline">
                Manage mentor hub
              </Link>
            </div>
            {data.mentoring.length === 0 ? (
              <ExploreCoursesEmptyState mode="mentor" courses={explore} />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {data.mentoring.map((row) => (
                  <li key={row.id} className="rounded-2xl border border-rule bg-white p-5 shadow-2xs">
                    <p className="text-xs font-semibold text-accent">{row.course.category}</p>
                    <h3 className="mt-1 font-display text-base font-semibold text-ink">{row.course.title}</h3>
                    <p className="mt-2 text-xs text-muted">
                      {(row.course._count?.participants ?? 0)} {(row.course._count?.participants ?? 0) === 1 ? "learner" : "learners"} enrolled
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        href={`/dashboard/mentor/courses/${row.course.slug}`}
                        className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                      >
                        Teaching workspace
                      </Link>
                      <Link
                        href={`/dashboard/courses/${row.course.slug}/meetings`}
                        className="rounded-lg border border-rule px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand-400"
                      >
                        Meetings
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 1-on-1 Student Sessions Booked */}
          <section>
            <h2 className="mb-3 font-display text-xl font-semibold text-ink">
              1-on-1 student sessions booked ({mentorOneOnOne.length})
            </h2>
            {mentorOneOnOne.length === 0 ? (
              <div className="rounded-2xl border border-rule bg-white p-5 text-sm text-muted">
                No upcoming 1-on-1 student sessions booked right now.
              </div>
            ) : (
              <ul className="divide-y divide-rule rounded-2xl border border-rule bg-white">
                {mentorOneOnOne.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
                    <div>
                      <p className="font-semibold text-ink">
                        {s.title} {s.learner ? `· Student: ${s.learner.firstName} ${s.learner.lastName}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {s.course.title} · {formatDate(s.scheduledAt)} ·{" "}
                        {new Date(s.scheduledAt).getTime() > now
                          ? `Starts in ${formatCountdown(new Date(s.scheduledAt).getTime() - now)}`
                          : "Live"}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={sharingMeetingId === s.id}
                      onClick={() => void toggleShareMeetingLink(s)}
                      className="rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-800"
                    >
                      {s.isLinkShared ? "Hide link" : "Add / Share link"}
                    </button>
                    {linkDraftFor === s.id && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (linkDraftUrl.trim()) void toggleShareMeetingLink(s, linkDraftUrl.trim());
                        }}
                        className="mt-2 flex w-full flex-wrap items-center gap-2 border-t border-rule pt-2"
                      >
                        <input
                          type="url"
                          required
                          value={linkDraftUrl}
                          onChange={(e) => setLinkDraftUrl(e.target.value)}
                          placeholder="https://meet..."
                          aria-label="Session meeting URL"
                          className="h-9 min-w-[14rem] flex-1 rounded-lg border border-rule bg-paper px-3 text-xs outline-none focus:border-brand-600"
                        />
                        <button
                          type="submit"
                          disabled={sharingMeetingId === s.id || !linkDraftUrl.trim()}
                          className="rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800 disabled:opacity-50"
                        >
                          Save &amp; share
                        </button>
                        <button
                          type="button"
                          onClick={() => setLinkDraftFor(null)}
                          className="rounded-lg border border-rule px-3 py-1.5 text-xs font-semibold text-muted"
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

          {/* Mentor Applications + Admin Interview Countdown */}
          <section>
            <h2 className="mb-3 font-display text-xl font-semibold text-ink">
              Mentor applications &amp; admin interviews ({data.applications.length})
            </h2>
            {data.applications.length === 0 ? (
              <div className="rounded-2xl border border-rule bg-white p-5 text-sm text-muted">
                No mentor applications submitted yet. Visit any course to apply.
              </div>
            ) : (
              <ul className="space-y-3">
                {data.applications.map((app) => {
                  const meta = getApplicationMeta(app.status);
                  const interviewRemaining = app.interviewAt ? new Date(app.interviewAt).getTime() - now : null;
                  return (
                    <li key={app.id} className="rounded-2xl border border-rule bg-white p-5 shadow-2xs">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className={cn("font-semibold uppercase tracking-wider", meta.textColor)}>
                              {meta.label}
                            </span>
                            <span className="text-muted">· Applied {formatDate(app.createdAt)}</span>
                          </div>
                          <h3 className="mt-1 font-display text-base font-bold text-ink">{app.course.title}</h3>
                          <p className="mt-1 text-xs text-ink-2">{meta.desc}</p>
                          {app.status === "INTERVIEW_SCHEDULED" && app.interviewAt && (
                            <p className="mt-1.5 text-xs font-semibold text-brand-700">
                              Admin interview scheduled: {formatDate(app.interviewAt)}
                              {interviewRemaining !== null && interviewRemaining > 0
                                ? ` · Countdown: ${formatCountdown(interviewRemaining)}`
                                : " · Active / Ready"}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {app.status === "INTERVIEW_SCHEDULED" && app.interviewUrl && (
                            <a
                              href={app.interviewUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-10 items-center rounded-xl bg-brand-700 px-4 text-xs font-semibold text-white hover:bg-brand-800"
                            >
                              Join interview
                            </a>
                          )}
                          <Link
                            href={`/dashboard/mentor/applications/${app.id}`}
                            className="inline-flex h-10 items-center rounded-xl border border-rule px-4 text-xs font-semibold text-ink hover:border-brand-300"
                          >
                            Application details
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Quick Navigation Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setRoleMode("seeker");
            setChatOpen(true);
          }}
          className="group cursor-pointer rounded-2xl border border-rule bg-white p-5 text-left shadow-2xs transition hover:border-brand-300"
        >
          <div className="flex items-center justify-between text-accent">
            <ChatBubbleOutlineOutlined fontSize="small" />
            {data.unreadMessages > 0 && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white">
                {data.unreadMessages} unread
              </span>
            )}
          </div>
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-accent">
            Mentor Chats ({data.chattedMentorsCount})
          </h3>
          <p className="mt-1 text-xs text-muted">Toggle inline chat drawer or reply to mentors.</p>
        </button>

        <Link
          href="/dashboard/community"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300"
        >
          <EmojiEvents className="text-accent" fontSize="small" />
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-accent">
            Community Voting
          </h3>
          <p className="mt-1 text-xs text-muted">Vote on upcoming courses open to all users.</p>
        </Link>

        <Link
          href="/resources"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300"
        >
          <MenuBook className="text-accent" fontSize="small" />
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-accent">
            Free Resources
          </h3>
          <p className="mt-1 text-xs text-muted">Open modules &amp; notes curated by Admin.</p>
        </Link>

        <Link
          href="/dashboard/settings"
          className="group rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300"
        >
          <Handshake className="text-accent" fontSize="small" />
          <h3 className="mt-3 font-display text-sm font-semibold text-ink group-hover:text-accent">
            Settings &amp; Resume
          </h3>
          <p className="mt-1 text-xs text-muted">Update your profile and upload resume to apply.</p>
        </Link>
      </section>
    </div>
  );
}
