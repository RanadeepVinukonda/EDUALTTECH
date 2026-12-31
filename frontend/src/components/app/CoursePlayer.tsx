"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiGet, apiPost, apiPut } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useAuth } from "@/components/app/AuthProvider";
import { useRouter } from "next/navigation";
import { notifyError, notifySuccess } from "@/lib/notify";
import MarkdownArticleViewer from "@/components/ui/MarkdownArticleViewer";
import ChatView from "@/components/app/ChatView";
import Button, { buttonClass } from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import Menu from "@mui/icons-material/Menu";
import Close from "@mui/icons-material/Close";
import CheckCircle from "@mui/icons-material/CheckCircle";
import RadioButtonUnchecked from "@mui/icons-material/RadioButtonUnchecked";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ViewSidebarOutlined from "@mui/icons-material/ViewSidebarOutlined";
import PlayCircle from "@mui/icons-material/PlayCircle";
import ArticleOutlined from "@mui/icons-material/ArticleOutlined";
import AssignmentOutlined from "@mui/icons-material/AssignmentOutlined";
import ArchitectureOutlined from "@mui/icons-material/ArchitectureOutlined";
import EventOutlined from "@mui/icons-material/EventOutlined";
import WorkspacePremiumOutlined from "@mui/icons-material/WorkspacePremiumOutlined";
import ForumOutlined from "@mui/icons-material/ForumOutlined";

interface PlayerLesson {
  id: string;
  title: string;
  type: "VIDEO" | "READING" | "PROJECT";
  unitType?: string | null;
  learningObjective?: string | null;
  estimatedMinutes?: number | null;
  isMandatory: boolean;
  textContent?: string | null;
  videoPlaybackUrl?: string | null;
  readingContent?: {
    sanitizedHtml: string;
    tocJson?: Array<{ id: string; text: string; level: number }>;
    wordCount: number;
    readingMinutes: number;
  } | null;
  videoContent?: {
    durationSeconds?: number | null;
    transcriptText?: string | null;
    learningObjectives: string[];
  } | null;
  resources: Array<{ id: string; title: string; kind: string; url?: string | null }>;
  resourceArticle?: { id: string; title: string; content: string; estimatedMinutes: number } | null;
}

interface PlayerAssignment {
  id: string;
  title: string;
  description: string;
  problemStatement: string;
  instructions: string;
  learningObjectives: string[];
  deadlineAt?: string | null;
  maxMarks: number;
  allowedFormats: string[];
  allowResubmission: boolean;
  maxAttempts: number;
  rubric?: {
    title: string;
    criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }>;
  } | null;
}

interface PlayerProject {
  id: string;
  title: string;
  overview: string;
  problemStatement: string;
  background?: string | null;
  objectives: string[];
  requiredSkills: string[];
  functionalRequirements: string[];
  technicalRequirements: string[];
  tools: string[];
  constraints: string[];
  domainSubmissionSchemaJson?: {
    domainType: string;
    fields: Array<{ key: string; label: string; kind: string; required: boolean }>;
  } | null;
  milestones: Array<{
    id: string;
    order: number;
    title: string;
    instructions: string;
    deliverables: string[];
    deadlineAt?: string | null;
    isRequired: boolean;
  }>;
  rubric?: {
    title: string;
    criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }>;
  } | null;
}

interface PlayerPayload {
  course: {
    id: string;
    slug: string;
    title: string;
    description: string;
    category: string;
    level?: string | null;
    learningOutcomes: string[];
    skillsGained: string[];
    prerequisites: string[];
    recommendedTools: string[];
  };
  isPreview: boolean;
  mentors: Array<{ id: string; firstName: string; lastName: string; bio?: string | null }>;
  intro: {
    welcomeMessage?: string;
    mentorBio?: string | null;
    howToUse?: string | null;
    introVideoPlaybackUrl?: string | null;
    requiredTools?: string[];
  };
  versionNumber: number;
  completionRules: Record<string, unknown>;
  chapters: Array<{
    id: string;
    title: string;
    summary?: string | null;
    order: number;
    topics: Array<{
      id: string;
      title: string;
      order: number;
      lessons: PlayerLesson[];
    }>;
  }>;
  assignments: PlayerAssignment[];
  projects: PlayerProject[];
  meetings: Array<{
    id: string;
    title: string;
    description?: string | null;
    scheduledAt: string;
    durationMin: number;
    meetingKind: string;
    instructions?: string | null;
  }>;
  completedLessonIds: string[];
  videoProgress: Array<{ lessonId: string; lastPositionSeconds: number; completionPct: number; isCompleted: boolean }>;
  assignmentSubmissions: Array<{
    id: string;
    assignmentId: string;
    attemptNumber: number;
    status: string;
    textContent?: string | null;
    submissionUrl?: string | null;
    repoUrl?: string | null;
    attachmentPaths: string[];
    score?: number | null;
    feedback?: string | null;
  }>;
  projectSubmissions: Array<{
    id: string;
    projectId: string;
    milestoneId?: string | null;
    attemptNumber: number;
    status: string;
    notes?: string | null;
    linksJson?: Record<string, string> | null;
    weightedScore?: number | null;
    mentorFeedback?: string | null;
  }>;
  completion: {
    overallPct: number;
    lessonsPct: number;
    assignmentsPct: number;
    projectsPct: number;
    attendancePct: number;
    isEligibleForCertificate: boolean;
    unmetConditions: string[];
    nextIncompleteAction: { kind: string; id?: string; title: string };
  } | null;
  certificate: { certificateNumber: string; issuedAt: string } | null;
}

type ActivePane =
  | { kind: "orientation" }
  | { kind: "lesson"; id: string }
  | { kind: "assignment"; id: string }
  | { kind: "project"; id: string }
  | { kind: "meetings" };

function toEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      return v ? `https://www.youtube.com/embed/${v}` : null;
    }
    if (parsed.hostname === "youtu.be") {
      return `https://www.youtube.com/embed${parsed.pathname}`;
    }
    if (parsed.hostname.includes("vimeo.com") && !parsed.hostname.includes("player.")) {
      return `https://player.vimeo.com/video${parsed.pathname}`;
    }
    return null;
  } catch {
    return null;
  }
}

export default function CoursePlayer({ slug, initialLessonId }: { slug: string; initialLessonId?: string }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<PlayerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<ActivePane>(initialLessonId ? { kind: "lesson", id: initialLessonId } : { kind: "orientation" });

  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [showDoubtModal, setShowDoubtModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<null | "complete" | "draft" | "submit" | "join">(null);

  // Assignment form state
  const [aText, setAText] = useState("");
  const [aUrl, setAUrl] = useState("");
  const [aRepo, setARepo] = useState("");
  const [aFiles, setAFiles] = useState<string[]>([]);

  // Project submission state
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string | null>(null);
  const [pNotes, setPNotes] = useState("");
  const [pLinks, setPLinks] = useState<Record<string, string>>({});
  const [pFiles, setPFiles] = useState<string[]>([]);

  // Video player ref & speed
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [showTranscript, setShowTranscript] = useState(false);
  const lastSyncRef = useRef(0);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await apiGet<PlayerPayload>(`/learn/courses/${slug}/player`);
      setData(res);
      if (initialLessonId) {
        setActive({ kind: "lesson", id: initialLessonId });
      }
    } catch (e) {
      setError(describeError(e, "Could not load course player."));
    } finally {
      setLoading(false);
    }
  }, [slug, initialLessonId]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(`/learn/${slug}`)}`);
      return;
    }
    if (!authLoading && user) {
      void load();
    }
  }, [authLoading, user, router, slug, load]);

  const orderedItems = useMemo(() => {
    if (!data) return [] as ActivePane[];
    const list: ActivePane[] = [{ kind: "orientation" }];
    for (const ch of data.chapters) {
      for (const top of ch.topics) {
        for (const l of top.lessons) list.push({ kind: "lesson", id: l.id });
      }
    }
    for (const a of data.assignments) list.push({ kind: "assignment", id: a.id });
    for (const p of data.projects) list.push({ kind: "project", id: p.id });
    if (data.meetings.length > 0) list.push({ kind: "meetings" });
    return list;
  }, [data]);

  const flatLessons = useMemo(() => {
    if (!data) return new Map<string, { lesson: PlayerLesson; weekTitle: string; moduleTitle: string }>();
    const map = new Map<string, { lesson: PlayerLesson; weekTitle: string; moduleTitle: string }>();
    for (const ch of data.chapters) {
      for (const top of ch.topics) {
        for (const l of top.lessons) map.set(l.id, { lesson: l, weekTitle: ch.title, moduleTitle: top.title });
      }
    }
    return map;
  }, [data]);

  const currentIdx = orderedItems.findIndex(
    (item) => item.kind === active.kind && (!("id" in item) || ("id" in active && item.id === active.id)),
  );
  const prevPane = currentIdx > 0 ? orderedItems[currentIdx - 1] : null;
  const nextPane = currentIdx >= 0 && currentIdx < orderedItems.length - 1 ? orderedItems[currentIdx + 1] : null;

  const activeLessonMeta = active.kind === "lesson" ? flatLessons.get(active.id) ?? null : null;
  const activeAssignment = active.kind === "assignment" ? data?.assignments.find((a) => a.id === active.id) ?? null : null;
  const activeProject = active.kind === "project" ? data?.projects.find((p) => p.id === active.id) ?? null : null;

  useEffect(() => {
    if (!activeLessonMeta || !videoRef.current || !data) return;
    const vp = data.videoProgress.find((v) => v.lessonId === activeLessonMeta.lesson.id);
    if (vp && vp.lastPositionSeconds > 3 && videoRef.current.currentTime < 1) {
      videoRef.current.currentTime = vp.lastPositionSeconds;
    }
  }, [activeLessonMeta, data]);

  async function syncVideoProgress(lessonId: string, position: number, duration: number, force = false) {
    const now = Date.now();
    if (!force && now - lastSyncRef.current < 8000) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    lastSyncRef.current = now;
    try {
      await apiPut(`/learn/lessons/${lessonId}/video-progress`, {
        lastPositionSeconds: position,
        watchedSeconds: position,
        durationSeconds: duration,
      });
      if (force) await load();
    } catch {
      // silent background sync
    }
  }

  async function markLessonComplete(lessonId: string) {
    setBusy(true);
    setBusyAction("complete");
    try {
      await apiPost(`/learn/lessons/${lessonId}/complete`, {});
      notifySuccess("Lesson marked complete.");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not update completion."));
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  }

  async function uploadSubmissionFile(file: File, target: "assignment" | "project") {
    if (!data) return;
    setBusy(true);
    try {
      const sig = await apiPost<{ uploadUrl: string; storagePath: string }>("/learn/submissions/sign-upload", {
        courseId: data.course.id,
        filename: file.name,
        sizeBytes: file.size,
      });
      const up = await fetch(sig.uploadUrl, { method: "PUT", body: file });
      if (!up.ok) throw new Error("Upload failed");
      if (target === "assignment") setAFiles((f) => [...f, sig.storagePath]);
      else setPFiles((f) => [...f, sig.storagePath]);
      notifySuccess(`${file.name} uploaded.`);
    } catch (e) {
      notifyError(describeError(e, "File upload failed."));
    } finally {
      setBusy(false);
    }
  }

  async function submitAssignment(mode: "DRAFT" | "SUBMIT") {
    if (!activeAssignment) return;
    setBusy(true);
    setBusyAction(mode === "DRAFT" ? "draft" : "submit");
    try {
      await apiPost(`/learn/assignments/${activeAssignment.id}/submissions`, {
        mode,
        textContent: aText || null,
        submissionUrl: aUrl.trim() || null,
        repoUrl: aRepo.trim() || null,
        attachmentPaths: aFiles,
      });
      notifySuccess(mode === "SUBMIT" ? "Assignment submitted for review." : "Draft saved.");
      if (mode === "SUBMIT") {
        setAText("");
        setAUrl("");
        setARepo("");
        setAFiles([]);
      }
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not save assignment submission."));
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  }

  async function submitProject(mode: "DRAFT" | "SUBMIT") {
    if (!activeProject) return;
    setBusy(true);
    setBusyAction(mode === "DRAFT" ? "draft" : "submit");
    try {
      await apiPost(`/learn/projects/${activeProject.id}/submissions`, {
        milestoneId: selectedMilestoneId,
        mode,
        notes: pNotes || null,
        linksJson: Object.keys(pLinks).length ? pLinks : null,
        attachmentPaths: pFiles,
      });
      notifySuccess(mode === "SUBMIT" ? "Project submitted for review." : "Project draft saved.");
      if (mode === "SUBMIT") {
        setPNotes("");
        setPFiles([]);
      }
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not save project submission."));
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  }

  async function joinMeeting(meetingId: string) {
    setBusy(true);
    setBusyAction("join");
    try {
      const res = await apiPost<{ meetingUrl: string }>(`/learn/meetings/${meetingId}/join`, {});
      window.open(res.meetingUrl, "_blank", "noopener,noreferrer");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Session is not open for joining yet."));
    } finally {
      setBusy(false);
      setBusyAction(null);
    }
  }

  if (authLoading || loading) return <div className="grid min-h-screen place-items-center"><Spinner label="Loading learning workspace…" /></div>;
  if (error || !data) return <ErrorState message={error ?? "Course player unavailable"} onRetry={() => void load()} />;

  const completedSet = new Set(data.completedLessonIds);
  const progressPct = data.completion?.overallPct ?? 0;
  const totalLessonCount = flatLessons.size;

  function formatDurationLabel(mins?: number | null): string | null {
    if (!mins || !Number.isFinite(mins)) return null;
    if (mins >= 60) {
      const hrs = mins / 60;
      return `${Number.isInteger(hrs) ? hrs : hrs.toFixed(1)} hr`;
    }
    return `${mins} min`;
  }

  function parseLegacyOutline(raw?: string | null): {
    isLegacyScaffold: boolean;
    unitType?: string;
    duration?: string;
    objective?: string;
  } {
    if (!raw) return { isLegacyScaffold: false };
    const trimmed = raw.trim();
    if (!trimmed.startsWith("### Topic Outline") && !trimmed.includes("Note for Mentor:")) {
      return { isLegacyScaffold: false };
    }
    const typeMatch = trimmed.match(/\*\*Type:\*\*\s*([^\n]+)/i);
    const durMatch = trimmed.match(/\*\*Duration:\*\*\s*([^\n]+)/i);
    const scopeMatch = trimmed.match(/\*\*Mentor Scope:\*\*\s*([^\n]+)/i);
    return {
      isLegacyScaffold: true,
      unitType: typeMatch?.[1]?.trim(),
      duration: durMatch?.[1]?.trim(),
      objective: scopeMatch?.[1]?.trim(),
    };
  }

  function stripTrailingDuration(title: string): string {
    return title.replace(/\s*\(\d+\s*(?:min|hr|hrs|h|m)\)\s*$/i, "").trim();
  }

  function lessonIcon(l: PlayerLesson, isActive: boolean) {
    const cls = `shrink-0 ${isActive ? "text-brand-700" : "text-slate-400"}`;
    const uType = (l.unitType ?? "").toUpperCase();
    const titleLower = l.title.toLowerCase();
    if (l.videoPlaybackUrl || l.type === "VIDEO" || uType === "VIDEO") return <PlayCircle className={cls} sx={{ fontSize: 15 }} />;
    if (uType === "LIVE_SESSION" || uType === "DOUBT_SESSION" || titleLower.includes("live ") || titleLower.includes("doubt session")) {
      return <EventOutlined className={cls} sx={{ fontSize: 15 }} />;
    }
    if (l.type === "PROJECT" || uType === "PROJECT" || titleLower.includes("capstone") || titleLower.includes("project")) {
      return <ArchitectureOutlined className={cls} sx={{ fontSize: 15 }} />;
    }
    if (uType === "ASSIGNMENT" || uType === "PRACTICAL_EXERCISE") return <AssignmentOutlined className={cls} sx={{ fontSize: 15 }} />;
    return <ArticleOutlined className={cls} sx={{ fontSize: 15 }} />;
  }

  function getPaneLabel(pane: ActivePane): string {
    if (pane.kind === "orientation") return "Orientation";
    if (pane.kind === "meetings") return "Live sessions";
    if (pane.kind === "lesson") return flatLessons.get(pane.id)?.lesson.title ?? "Next lesson";
    if (pane.kind === "assignment") return data?.assignments.find((a) => a.id === pane.id)?.title ?? "Assignment";
    if (pane.kind === "project") return data?.projects.find((p) => p.id === pane.id)?.title ?? "Project";
    return "Continue";
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-4 py-3.5">
        <Link href={`/dashboard/courses/${data.course.slug}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
          <ArrowBack fontSize="inherit" /> Course overview
        </Link>
        <h2 className="mt-1.5 line-clamp-2 font-display text-sm font-semibold text-ink-900">{data.course.title}</h2>
        <div className="mt-2.5 space-y-1.5">
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full rounded-full bg-brand-600 transition-all duration-300" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
            <span>{completedSet.size} of {totalLessonCount} completed</span>
            <span className="font-semibold text-ink-700">{progressPct}%</span>
          </div>
        </div>
      </div>

      <nav aria-label="Course curriculum" className="flex-1 space-y-5 overflow-y-auto px-3 py-4 text-xs">
        <button
          type="button"
          onClick={() => { setActive({ kind: "orientation" }); setLeftDrawerOpen(false); }}
          className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-medium transition ${
            active.kind === "orientation" ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-slate-100"
          }`}
        >
          <WorkspacePremiumOutlined fontSize="small" /> Overview & progress
        </button>

        {data.chapters.map((ch) => (
          <div key={ch.id} className="space-y-1.5">
            <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">{ch.title}</p>
            {ch.topics.map((top) => {
              const hideDuplicateTopicHeading =
                top.lessons.length === 1 &&
                stripTrailingDuration(top.title).toLowerCase() === top.lessons[0]!.title.trim().toLowerCase();
              return (
                <div key={top.id} className="space-y-0.5">
                  {!hideDuplicateTopicHeading && (
                    <p className="px-2 pt-1 text-[11px] font-semibold text-slate-600">{stripTrailingDuration(top.title)}</p>
                  )}
                  {top.lessons.map((l) => {
                    const done = completedSet.has(l.id);
                    const isActive = active.kind === "lesson" && active.id === l.id;
                    const durMatch = top.title.match(/\((\d+\s*(?:min|hr|hrs|h|m))\)/i)?.[1];
                    const durLabel = formatDurationLabel(l.estimatedMinutes) ?? durMatch ?? null;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => { setActive({ kind: "lesson", id: l.id }); setLeftDrawerOpen(false); }}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                          isActive ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-slate-100"
                        }`}
                      >
                        {done ? (
                          <CheckCircle className="shrink-0 text-brand-600" sx={{ fontSize: 16 }} />
                        ) : (
                          <RadioButtonUnchecked className="shrink-0 text-slate-300" sx={{ fontSize: 16 }} />
                        )}
                        {lessonIcon(l, isActive)}
                        <span className="min-w-0 flex-1 truncate">{l.title}</span>
                        {durLabel && (
                          <span className="shrink-0 text-[10px] font-medium text-slate-400 tabular-nums">{durLabel}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ))}

        {data.assignments.length > 0 && (
          <div className="space-y-1 border-t border-slate-200 pt-3">
            <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Assignments</p>
            {data.assignments.map((a) => {
              const isActive = active.kind === "assignment" && active.id === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => { setActive({ kind: "assignment", id: a.id }); setLeftDrawerOpen(false); }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    isActive ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-slate-100"
                  }`}
                >
                  <AssignmentOutlined sx={{ fontSize: 16 }} />
                  <span className="min-w-0 flex-1 truncate">{a.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {data.projects.length > 0 && (
          <div className="space-y-1 border-t border-slate-200 pt-3">
            <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Capstone Projects</p>
            {data.projects.map((p) => {
              const isActive = active.kind === "project" && active.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setActive({ kind: "project", id: p.id });
                    setSelectedMilestoneId(p.milestones[0]?.id ?? null);
                    setLeftDrawerOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    isActive ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-slate-100"
                  }`}
                >
                  <ArchitectureOutlined sx={{ fontSize: 16 }} />
                  <span className="min-w-0 flex-1 truncate">{p.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {data.meetings.length > 0 && (
          <div className="space-y-1 border-t border-slate-200 pt-3">
            <button
              type="button"
              onClick={() => { setActive({ kind: "meetings" }); setLeftDrawerOpen(false); }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                active.kind === "meetings" ? "bg-brand-50 font-semibold text-brand-800" : "text-ink-700 hover:bg-slate-100"
              }`}
            >
              <EventOutlined sx={{ fontSize: 16 }} />
              <span>Live & Doubt Sessions ({data.meetings.length})</span>
            </button>
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50">
      {/* Player Top Bar (Desktop + Mobile responsive) */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Toggle syllabus navigation"
            onClick={() => setLeftDrawerOpen((v) => !v)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-ink-700 hover:bg-slate-100 lg:hidden"
          >
            <Menu fontSize="small" />
          </button>
          <span className="truncate font-display text-sm font-semibold text-ink-900 sm:text-base">{data.course.title}</span>
          {data.isPreview && (
            <span className="hidden rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900 sm:inline">
              Staff Preview
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {data.certificate && (
            <Link
              href={`/certificates/${data.certificate.certificateNumber}`}
              className={buttonClass("secondary", "sm", "hidden sm:inline-flex gap-1 text-xs")}
            >
              <WorkspacePremiumOutlined fontSize="inherit" /> Certificate
            </Link>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setShowDoubtModal((v) => !v)}
            className="gap-1 text-xs"
          >
            <ForumOutlined fontSize="inherit" /> Ask Doubt
          </Button>
          <button
            type="button"
            aria-label="Toggle context details"
            onClick={() => setContextOpen((v) => !v)}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-ink-700 hover:bg-slate-100"
          >
            <ViewSidebarOutlined fontSize="inherit" />
            <span className="hidden sm:inline">{contextOpen ? "Hide info" : "Details"}</span>
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="relative flex flex-1">
        {/* Desktop Left Sidebar */}
        <aside className="hidden w-76 shrink-0 border-r border-slate-200 bg-white lg:block">
          <div className="sticky top-14 h-[calc(100vh-3.5rem)]">{sidebarContent}</div>
        </aside>

        {/* Mobile Left Slide-Over Drawer */}
        {leftDrawerOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div className="fixed inset-0 bg-ink-900/40" onClick={() => setLeftDrawerOpen(false)} />
            <aside className="relative z-10 flex w-80 max-w-[85vw] flex-col bg-white shadow-xl">
              <div className="flex justify-end border-b border-slate-200 p-2">
                <button type="button" onClick={() => setLeftDrawerOpen(false)} className="rounded-lg p-2 text-slate-500">
                  <Close fontSize="small" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden">{sidebarContent}</div>
            </aside>
          </div>
        )}

        {/* Center Main Content Area */}
        <main className="min-w-0 flex-1 overflow-y-auto px-4 py-6 pb-24 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-3xl space-y-6">
            {/* ORIENTATION */}
            {active.kind === "orientation" && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
                    Version v{data.versionNumber} · {data.course.category}
                  </p>
                  <h1 className="font-display text-2xl font-bold text-ink-900 sm:text-3xl">{data.course.title}</h1>
                  <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-wrap">
                    {data.intro.welcomeMessage || data.course.description}
                  </p>

                  {data.intro.introVideoPlaybackUrl && (
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-black">
                      <video controls playsInline className="aspect-video w-full" src={data.intro.introVideoPlaybackUrl} />
                    </div>
                  )}

                  {data.completion && (
                    <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-brand-800">Next recommended step</p>
                          <p className="font-semibold text-sm text-ink-900">{data.completion.nextIncompleteAction.title}</p>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            const act = data.completion!.nextIncompleteAction;
                            if (act.kind === "LESSON" && act.id) setActive({ kind: "lesson", id: act.id });
                            else if (act.kind === "ASSIGNMENT" && act.id) setActive({ kind: "assignment", id: act.id });
                            else if (act.kind === "PROJECT" && act.id) setActive({ kind: "project", id: act.id });
                            else if (orderedItems[1]) setActive(orderedItems[1]);
                          }}
                        >
                          {data.completion.overallPct > 0 ? "Continue Learning" : "Start Learning"}
                        </Button>
                      </div>
                      {data.completion.unmetConditions.length > 0 && (
                        <ul className="space-y-1 text-xs text-slate-700">
                          {data.completion.unmetConditions.map((u, i) => <li key={i}>• {u}</li>)}
                        </ul>
                      )}
                    </div>
                  )}
                </div>

                {data.course.learningOutcomes.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                    <h2 className="font-display text-lg font-semibold text-ink-900">What you will master</h2>
                    <ul className="grid gap-2 sm:grid-cols-2 text-sm text-slate-700">
                      {data.course.learningOutcomes.map((o, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle className="mt-0.5 shrink-0 text-brand-600" sx={{ fontSize: 16 }} />
                          <span>{o}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* LESSON (VIDEO & EDITORIAL READER) */}
            {active.kind === "lesson" && activeLessonMeta && (() => {
              const lesson = activeLessonMeta.lesson;
              const scaffold = parseLegacyOutline(lesson.textContent);
              const durText = formatDurationLabel(lesson.estimatedMinutes) ?? scaffold.duration ?? null;
              const displayObjective = lesson.learningObjective || scaffold.objective || null;
              const cleanModuleLabel =
                stripTrailingDuration(activeLessonMeta.moduleTitle).toLowerCase() === lesson.title.trim().toLowerCase()
                  ? null
                  : stripTrailingDuration(activeLessonMeta.moduleTitle);
              const typeBadge =
                lesson.type === "PROJECT" || lesson.title.toLowerCase().includes("capstone")
                  ? "Capstone project"
                  : lesson.videoPlaybackUrl || lesson.type === "VIDEO"
                    ? "Video lesson"
                    : scaffold.unitType
                      ? scaffold.unitType.replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase())
                      : "Reading";

              return (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{activeLessonMeta.weekTitle}</span>
                    {cleanModuleLabel && <span>· {cleanModuleLabel}</span>}
                    <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                      {typeBadge}
                    </span>
                    {durText && <span className="tabular-nums text-slate-500">· {durText}</span>}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-[1.75rem]">
                      {lesson.title}
                    </h1>
                    <Button
                      type="button"
                      size="sm"
                      variant={completedSet.has(lesson.id) ? "secondary" : "primary"}
                      loading={busyAction === "complete"}
                      disabled={busy && busyAction !== "complete"}
                      onClick={() => void markLessonComplete(lesson.id)}
                    >
                      {completedSet.has(lesson.id) ? "Completed ✓" : "Mark complete"}
                    </Button>
                  </div>
                  {displayObjective && (
                    <p className="text-sm leading-relaxed text-slate-600">{displayObjective}</p>
                  )}
                </div>

                {/* Video Player */}
                {activeLessonMeta.lesson.videoPlaybackUrl && (
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3">
                    {toEmbedUrl(activeLessonMeta.lesson.videoPlaybackUrl) ? (
                      <iframe
                        src={toEmbedUrl(activeLessonMeta.lesson.videoPlaybackUrl)!}
                        className="aspect-video w-full rounded-xl"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        title={activeLessonMeta.lesson.title}
                      />
                    ) : (
                      <video
                        ref={videoRef}
                        controls
                        playsInline
                        src={activeLessonMeta.lesson.videoPlaybackUrl}
                        onTimeUpdate={(e) => {
                          const v = e.currentTarget;
                          void syncVideoProgress(activeLessonMeta.lesson.id, v.currentTime, v.duration, false);
                        }}
                        onPause={(e) => {
                          const v = e.currentTarget;
                          void syncVideoProgress(activeLessonMeta.lesson.id, v.currentTime, v.duration, true);
                        }}
                        onEnded={(e) => {
                          const v = e.currentTarget;
                          void syncVideoProgress(activeLessonMeta.lesson.id, v.duration, v.duration, true);
                        }}
                        className="aspect-video w-full rounded-xl bg-black"
                      />
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <span>Speed:</span>
                        {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              setPlaybackRate(rate);
                              if (videoRef.current) videoRef.current.playbackRate = rate;
                            }}
                            className={`rounded px-2 py-0.5 font-semibold ${playbackRate === rate ? "bg-brand-600 text-white" : "hover:bg-slate-100"}`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                      {activeLessonMeta.lesson.videoContent?.transcriptText && (
                        <button type="button" onClick={() => setShowTranscript((v) => !v)} className="font-semibold text-brand-700 hover:underline">
                          {showTranscript ? "Hide transcript" : "Show transcript"}
                        </button>
                      )}
                    </div>
                    {showTranscript && activeLessonMeta.lesson.videoContent?.transcriptText && (
                      <div className="max-h-48 overflow-y-auto rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                        {activeLessonMeta.lesson.videoContent.transcriptText}
                      </div>
                    )}
                  </div>
                )}

                {/* Editorial Reading Surface */}
                {activeLessonMeta.lesson.readingContent?.sanitizedHtml ? (
                  <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 space-y-4">
                    {activeLessonMeta.lesson.readingContent.tocJson && activeLessonMeta.lesson.readingContent.tocJson.length > 1 && (
                      <details className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                        <summary className="cursor-pointer font-semibold text-ink-900">
                          Table of contents ({activeLessonMeta.lesson.readingContent.readingMinutes} min read)
                        </summary>
                        <ul className="mt-2 space-y-1 pl-2">
                          {activeLessonMeta.lesson.readingContent.tocJson.map((h) => (
                            <li key={h.id} style={{ paddingLeft: `${(h.level - 1) * 10}px` }}>
                              <a href={`#${h.id}`} className="text-brand-700 hover:underline">{h.text}</a>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <div
                      className="richtext-body prose-slate max-w-[72ch] text-[15px] leading-7 text-ink-800"
                      dangerouslySetInnerHTML={{ __html: activeLessonMeta.lesson.readingContent.sanitizedHtml }}
                    />
                  </article>
                ) : lesson.textContent && !scaffold.isLegacyScaffold ? (
                  <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 shadow-xs">
                    <MarkdownArticleViewer content={lesson.textContent} />
                  </article>
                ) : !lesson.videoPlaybackUrl && !lesson.resourceArticle ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-4">
                    <div className="flex items-start gap-3.5">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                        {lessonIcon(lesson, true)}
                      </div>
                      <div className="min-w-0 space-y-1.5">
                        <h2 className="font-display text-base font-semibold text-ink-900">
                          {typeBadge === "Capstone project"
                            ? "Capstone brief is being prepared"
                            : "Lesson material coming soon"}
                        </h2>
                        <p className="max-w-xl text-sm leading-relaxed text-slate-600">
                          Your mentor will publish the full {typeBadge.toLowerCase()} resources for this unit here. You can ask a question anytime using Ask Doubt above.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeLessonMeta.lesson.resourceArticle && (
                  <article className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">Knowledge Guide</p>
                    <h2 className="font-display text-lg font-semibold">{activeLessonMeta.lesson.resourceArticle.title}</h2>
                    <MarkdownArticleViewer content={activeLessonMeta.lesson.resourceArticle.content} />
                  </article>
                )}
              </div>
              );
            })()}

            {/* ASSIGNMENT WORKSPACE */}
            {active.kind === "assignment" && activeAssignment && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h1 className="font-display text-2xl font-bold text-ink-900">{activeAssignment.title}</h1>
                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800">
                      Max Marks: {activeAssignment.maxMarks}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{activeAssignment.problemStatement}</p>
                  <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 whitespace-pre-wrap">
                    <p className="mb-1 font-semibold text-ink-900">Instructions</p>
                    {activeAssignment.instructions}
                  </div>
                </div>

                {/* Submission Form */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <h2 className="font-display text-base font-semibold text-ink-900">Your Submission</h2>
                  <textarea
                    rows={5}
                    value={aText}
                    onChange={(e) => setAText(e.target.value)}
                    placeholder="Write your solution notes or answer…"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input type="url" value={aUrl} onChange={(e) => setAUrl(e.target.value)} placeholder="Deliverable link (optional https://…)" />
                    <Input type="url" value={aRepo} onChange={(e) => setARepo(e.target.value)} placeholder="GitHub repo link (optional)" />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Attach files (PDF, ZIP, screenshots)</label>
                    <input
                      type="file"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadSubmissionFile(f, "assignment");
                      }}
                      className="text-xs"
                    />
                    {aFiles.length > 0 && <p className="mt-1 text-xs text-emerald-700">{aFiles.length} file(s) attached</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" loading={busyAction === "draft"} disabled={busy && busyAction !== "draft"} onClick={() => void submitAssignment("DRAFT")}>Save draft</Button>
                    <Button type="button" loading={busyAction === "submit"} disabled={busy && busyAction !== "submit"} onClick={() => void submitAssignment("SUBMIT")}>Submit assignment</Button>
                  </div>
                </div>

                {/* Previous attempts */}
                {data.assignmentSubmissions.filter((s) => s.assignmentId === activeAssignment.id).map((s) => (
                  <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1">
                    <p className="font-semibold text-ink-900">Attempt #{s.attemptNumber} · {s.status} {s.score != null && `· Score: ${s.score}/${activeAssignment.maxMarks}`}</p>
                    {s.feedback && <p className="text-slate-700">Mentor feedback: {s.feedback}</p>}
                  </div>
                ))}
              </div>
            )}

            {/* PROJECT MILESTONE WORKSPACE */}
            {active.kind === "project" && activeProject && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                  <h1 className="font-display text-2xl font-bold text-ink-900">{activeProject.title}</h1>
                  <p className="text-sm text-slate-700">{activeProject.overview}</p>
                  <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 whitespace-pre-wrap">
                    <p className="mb-1 font-semibold text-ink-900">Problem Statement</p>
                    {activeProject.problemStatement}
                  </div>
                </div>

                {/* Milestone Progression Tabs */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                  <h2 className="font-display text-base font-semibold text-ink-900">Project Milestones & Submission</h2>
                  <div className="flex flex-wrap gap-2">
                    {activeProject.milestones.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedMilestoneId(m.id)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                          selectedMilestoneId === m.id ? "bg-brand-600 text-white" : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {m.order}. {m.title}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setSelectedMilestoneId(null)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                        selectedMilestoneId === null ? "bg-ink-900 text-white" : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      Final Capstone Delivery
                    </button>
                  </div>

                  {selectedMilestoneId && (() => {
                    const m = activeProject.milestones.find((x) => x.id === selectedMilestoneId);
                    return m ? (
                      <div className="rounded-xl bg-slate-50 p-4 text-xs space-y-1">
                        <p className="font-semibold text-ink-900">{m.title}</p>
                        <p className="text-slate-700">{m.instructions}</p>
                        <p className="text-slate-500">Deliverables: {m.deliverables.join(", ")}</p>
                      </div>
                    ) : null;
                  })()}

                  <textarea
                    rows={4}
                    value={pNotes}
                    onChange={(e) => setPNotes(e.target.value)}
                    placeholder="Submission summary, observations, or implementation notes…"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />

                  {activeProject.domainSubmissionSchemaJson?.fields.map((field) => (
                    <div key={field.key}>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">{field.label}</label>
                      <Input
                        value={pLinks[field.key] ?? ""}
                        onChange={(e) => setPLinks((l) => ({ ...l, [field.key]: e.target.value }))}
                        placeholder={`Enter ${field.label}…`}
                      />
                    </div>
                  ))}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">Upload milestone files</label>
                    <input
                      type="file"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void uploadSubmissionFile(f, "project");
                      }}
                      className="text-xs"
                    />
                    {pFiles.length > 0 && <p className="mt-1 text-xs text-emerald-700">{pFiles.length} file(s) attached</p>}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" loading={busyAction === "draft"} disabled={busy && busyAction !== "draft"} onClick={() => void submitProject("DRAFT")}>Save draft</Button>
                    <Button type="button" loading={busyAction === "submit"} disabled={busy && busyAction !== "submit"} onClick={() => void submitProject("SUBMIT")}>Submit for review</Button>
                  </div>
                </div>

                {activeProject.rubric && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
                    <h3 className="font-display text-sm font-semibold text-ink-900">Evaluation Rubric: {activeProject.rubric.title}</h3>
                    {activeProject.rubric.criteria.map((c) => (
                      <div key={c.id} className="flex items-center justify-between border-b border-slate-100 py-1.5 text-xs">
                        <span>{c.name}</span>
                        <span className="font-semibold text-slate-700">{c.weightPct}% (max {c.maxScore})</span>
                      </div>
                    ))}
                  </div>
                )}

                {data.projectSubmissions.filter((s) => s.projectId === activeProject.id).map((s) => (
                  <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-1">
                    <p className="font-semibold text-ink-900">Submission ({s.milestoneId ? "Milestone" : "Final Capstone"}) · {s.status} {s.weightedScore != null && `· ${s.weightedScore}%`}</p>
                    {s.mentorFeedback && <p className="text-slate-700">Mentor feedback: {s.mentorFeedback}</p>}
                  </div>
                ))}
              </div>
            )}

            {/* LIVE SESSIONS */}
            {active.kind === "meetings" && (
              <div className="space-y-3">
                <h1 className="font-display text-2xl font-bold text-ink-900">Live & Doubt Sessions</h1>
                {data.meetings.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
                    <div>
                      <span className="rounded bg-brand-50 px-2 py-0.5 text-[10px] font-bold uppercase text-brand-700">{m.meetingKind.replace("_", " ")}</span>
                      <h3 className="mt-1 font-semibold text-sm text-ink-900">{m.title}</h3>
                      <p className="text-xs text-slate-600">{formatDate(m.scheduledAt)} · {m.durationMin} min</p>
                    </div>
                    <Button type="button" size="sm" onClick={() => void joinMeeting(m.id)} loading={busyAction === "join"} disabled={busy && busyAction !== "join"}>
                      Join session
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {/* Bottom Prev/Next Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
              {prevPane ? (
                <button
                  type="button"
                  onClick={() => setActive(prevPane)}
                  className="inline-flex max-w-[46%] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:bg-slate-100 hover:text-ink-900"
                >
                  <ArrowBack className="shrink-0" sx={{ fontSize: 15 }} />
                  <span className="truncate">{getPaneLabel(prevPane)}</span>
                </button>
              ) : <span />}
              {nextPane ? (
                <button
                  type="button"
                  onClick={() => setActive(nextPane)}
                  className="inline-flex max-w-[48%] items-center gap-2 rounded-lg bg-brand-50 px-3 py-1.5 text-right text-xs font-semibold text-brand-800 transition hover:bg-brand-100"
                >
                  <span className="truncate">{getPaneLabel(nextPane)}</span>
                  <ArrowForward className="shrink-0" sx={{ fontSize: 15 }} />
                </button>
              ) : <span className="text-xs font-medium text-slate-400">End of course</span>}
            </div>
          </div>
        </main>

        {/* Collapsible Right Context Drawer */}
        {contextOpen && (
          <aside className="fixed inset-y-14 right-0 z-30 w-80 max-w-[90vw] overflow-y-auto border-l border-slate-200 bg-white p-4 shadow-lg lg:static lg:shadow-none">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <h3 className="font-display text-sm font-semibold text-ink-900">Lesson Context & Resources</h3>
              <button type="button" onClick={() => setContextOpen(false)} className="rounded p-1 text-slate-400 hover:text-ink-900">
                <Close fontSize="small" />
              </button>
            </div>
            <div className="mt-4 space-y-5 text-xs">
              {data.completion && (
                <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold text-ink-900">Progress Breakdown</p>
                  <p>Lessons: {data.completion.lessonsPct}%</p>
                  <p>Assignments: {data.completion.assignmentsPct}%</p>
                  <p>Projects: {data.completion.projectsPct}%</p>
                </div>
              )}
              {activeLessonMeta?.lesson.resources && activeLessonMeta.lesson.resources.length > 0 && (
                <div className="space-y-2">
                  <p className="font-semibold text-ink-900">Supporting Materials</p>
                  {activeLessonMeta.lesson.resources.map((r) => (
                    <a
                      key={r.id}
                      href={r.url || `/dashboard/courses/${data.course.slug}/resources`}
                      target={r.url ? "_blank" : undefined}
                      rel="noreferrer"
                      className="block rounded-lg border border-slate-200 px-3 py-2 font-medium text-brand-700 hover:bg-slate-50"
                    >
                      {r.title} ({r.kind})
                    </a>
                  ))}
                </div>
              )}
              <div>
                <p className="mb-1.5 font-semibold text-ink-900">Mentors</p>
                {data.mentors.map((m) => (
                  <p key={m.id} className="text-slate-700">{m.firstName} {m.lastName}</p>
                ))}
              </div>
            </div>
          </aside>
        )}

        {/* Scoped Doubt Drawer reusing ChatView */}
        {showDoubtModal && (
          <div className="fixed inset-0 z-50 flex items-end justify-end bg-ink-900/30 p-3 sm:p-5">
            <div className="flex max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <p className="font-display text-sm font-semibold text-ink-900">Course Doubt Support</p>
                  <p className="text-[11px] text-slate-500">Ask your mentor directly inside this course</p>
                </div>
                <button type="button" onClick={() => setShowDoubtModal(false)} className="rounded p-1 text-slate-500">
                  <Close fontSize="small" />
                </button>
              </div>
              <div className="overflow-y-auto p-3">
                <ChatView courseId={data.course.id} title={data.course.title} compact />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
