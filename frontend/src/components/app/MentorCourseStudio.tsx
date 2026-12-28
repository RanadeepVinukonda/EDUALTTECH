"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { notifyError, notifySuccess } from "@/lib/notify";
import type {
  BlueprintComplianceReport,
  BlueprintVersionRow,
  CourseQaReport,
} from "@/lib/ecosystem-types";
import Button, { buttonClass } from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import RichTextEditor from "@/components/ui/RichTextEditor";
import CheckCircle from "@mui/icons-material/CheckCircle";
import WarningAmber from "@mui/icons-material/WarningAmber";
import PublishIcon from "@mui/icons-material/Publish";
import Movie from "@mui/icons-material/Movie";
import Article from "@mui/icons-material/Article";
import AssignmentTurnedIn from "@mui/icons-material/AssignmentTurnedIn";
import Architecture from "@mui/icons-material/Architecture";
import Event from "@mui/icons-material/Event";
import Add from "@mui/icons-material/Add";
import Delete from "@mui/icons-material/Delete";

interface StudioLesson {
  id: string;
  title: string;
  type: string;
  blueprintRequirementId: string | null;
  isPublished: boolean;
  readingContent?: {
    richJson: Record<string, unknown>;
    draftJson?: Record<string, unknown> | null;
    lastAutosavedAt?: string | null;
    wordCount: number;
    readingMinutes: number;
    versionNumber: number;
  } | null;
  videoContent?: {
    sourceType: "UPLOAD" | "EXTERNAL_EMBED";
    videoPath?: string | null;
    externalUrl?: string | null;
    durationSeconds?: number | null;
    transcriptText?: string | null;
    learningObjectives: string[];
  } | null;
}

interface StudioAssignment {
  id: string;
  title: string;
  description: string;
  maxMarks: number;
  deadlineAt?: string | null;
  allowedFormats: string[];
  rubric?: {
    id: string;
    title: string;
    criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }>;
  } | null;
  _count: { submissions: number };
}

interface StudioProject {
  id: string;
  title: string;
  overview: string;
  difficulty: string;
  estimatedHours: number;
  milestones: Array<{ id: string; order: number; title: string; deliverables: string[] }>;
  rubric?: {
    id: string;
    title: string;
    criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }>;
  } | null;
  _count: { submissions: number };
}

interface StudioPayload {
  pendingAcceptance: boolean;
  course: {
    id: string;
    slug: string;
    title: string;
    description: string;
    category: string;
    level: string | null;
    lifecycleStatus: string;
    learningOutcomes: string[];
    prerequisites: string[];
  };
  blueprintVersion: BlueprintVersionRow | null;
  courseVersion?: {
    id: string;
    versionNumber: number;
    status: string;
    introJson: Record<string, unknown> | null;
    lessons: StudioLesson[];
    assignments: StudioAssignment[];
    projects: StudioProject[];
    meetings: Array<{ id: string; title: string; scheduledAt: string; durationMin: number; meetingKind: string; status: string }>;
    reviews: Array<{
      id: string;
      status: string;
      comments: Array<{
        id: string;
        targetType: string;
        comment: string;
        severity: string;
        isResolved: boolean;
      }>;
    }>;
  };
  compliance?: BlueprintComplianceReport;
  qa?: CourseQaReport;
}

interface SubmissionQueuePayload {
  assignmentSubmissions: Array<{
    id: string;
    status: string;
    attemptNumber: number;
    textContent?: string | null;
    submissionUrl?: string | null;
    repoUrl?: string | null;
    attachmentPaths: string[];
    score?: number | null;
    mentorFeedback?: string | null;
    assignment: {
      id: string;
      title: string;
      maxMarks: number;
      rubric?: { criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }> } | null;
    };
    learnerParticipant: { user: { firstName: string; lastName: string; email: string } };
  }>;
  projectSubmissions: Array<{
    id: string;
    status: string;
    attemptNumber: number;
    notes?: string | null;
    linksJson?: Record<string, string> | null;
    attachmentPaths: string[];
    weightedScore?: number | null;
    milestone?: { title: string } | null;
    project: {
      id: string;
      title: string;
      rubric?: { criteria: Array<{ id: string; name: string; weightPct: number; maxScore: number }> } | null;
    };
    learnerParticipant: { user: { firstName: string; lastName: string; email: string } };
  }>;
}

type StudioTab = "curriculum" | "intro" | "assignments" | "projects" | "grading";

export default function MentorCourseStudio({ courseId }: { courseId: string }) {
  const [data, setData] = useState<StudioPayload | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionQueuePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<StudioTab>("curriculum");
  const [busy, setBusy] = useState(false);

  // Active requirement/lesson editor drawer
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [editorKind, setEditorKind] = useState<"reading" | "video" | "session" | null>(null);
  const [readingDoc, setReadingDoc] = useState<Record<string, unknown>>({ type: "doc", content: [{ type: "paragraph" }] });

  // Video studio fields
  const [videoMode, setVideoMode] = useState<"UPLOAD" | "EXTERNAL_EMBED">("EXTERNAL_EMBED");
  const [videoUrl, setVideoUrl] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoDuration, setVideoDuration] = useState(600);
  const [videoTranscript, setVideoTranscript] = useState("");

  // Intro fields
  const [welcomeMsg, setWelcomeMsg] = useState("");
  const [mentorBio, setMentorBio] = useState("");
  const [introVideoUrl, setIntroVideoUrl] = useState("");
  const [howToUse, setHowToUse] = useState("");
  const [toolsText, setToolsText] = useState("");

  // Session form
  const [sessTitle, setSessTitle] = useState("");
  const [sessKind, setSessKind] = useState<"LIVE_SESSION" | "DOUBT_SESSION">("LIVE_SESSION");
  const [sessAt, setSessAt] = useState(() => new Date(Date.now() + 86400000).toISOString().slice(0, 16));
  const [sessUrl, setSessUrl] = useState("");

  // New Assignment form
  const [aTitle, setATitle] = useState("");
  const [aProblem, setAProblem] = useState("");
  const [aInstructions, setAInstructions] = useState("");
  const [aMarks, setAMarks] = useState(100);
  const [aReqId, setAReqId] = useState("");

  // New Project form
  const [pTitle, setPTitle] = useState("");
  const [pOverview, setPOverview] = useState("");
  const [pProblem, setPProblem] = useState("");
  const [pDomainType, setPDomainType] = useState<"SOFTWARE" | "DESIGN" | "AGRICULTURE" | "CREATIVE" | "RESEARCH" | "GENERAL">("GENERAL");
  const [pMilestones, setPMilestones] = useState([
    { title: "Milestone 1: Research & Scoping", instructions: "Submit initial discovery brief and plan.", deliverables: ["Problem brief"], isRequired: true },
    { title: "Milestone 2: Final Deliverable & Defense", instructions: "Submit finished project artifact and summary.", deliverables: ["Final project artifact"], isRequired: true },
  ]);
  const [pCriteria, setPCriteria] = useState([
    { name: "Quality & Correctness", description: "Meets domain quality criteria", weightPct: 50, maxScore: 10 },
    { name: "Completeness & Documentation", description: "Clear deliverables and explanation", weightPct: 50, maxScore: 10 },
  ]);

  // Grading modal state
  const [gradeTarget, setGradeTarget] = useState<{ kind: "assignment" | "project"; id: string; maxMarks: number } | null>(null);
  const [gradeScore, setGradeScore] = useState(80);
  const [gradeFeedback, setGradeFeedback] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const [st, sub] = await Promise.all([
        apiGet<StudioPayload>(`/mentor/courses/${courseId}/studio`),
        apiGet<SubmissionQueuePayload>(`/mentor/courses/${courseId}/submissions`).catch(() => null),
      ]);
      setData(st);
      setSubmissions(sub);
      const intro = (st.courseVersion?.introJson ?? {}) as Record<string, unknown>;
      setWelcomeMsg(typeof intro.welcomeMessage === "string" ? intro.welcomeMessage : st.course.description);
      setMentorBio(typeof intro.mentorBio === "string" ? intro.mentorBio : "");
      setIntroVideoUrl(typeof intro.introVideoUrl === "string" ? intro.introVideoUrl : "");
      setHowToUse(typeof intro.howToUse === "string" ? intro.howToUse : "");
      setToolsText(Array.isArray(intro.requiredTools) ? (intro.requiredTools as string[]).join(", ") : "");
    } catch (e) {
      setError(describeError(e, "Failed to load Mentor Studio."));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function respondOffer(action: "ACCEPT" | "DECLINE") {
    setBusy(true);
    try {
      await apiPost(`/mentor/assignments/${courseId}/respond`, { action });
      notifySuccess(action === "ACCEPT" ? "Assignment accepted! Studio unlocked." : "Assignment declined.");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not respond to assignment."));
    } finally {
      setBusy(false);
    }
  }

  async function openRequirementEditor(reqId: string, reqTitle: string, kind: "reading" | "video" | "session") {
    setBusy(true);
    try {
      const existing = data?.courseVersion?.lessons.find((l) => l.blueprintRequirementId === reqId);
      const lesson = existing
        ? existing
        : (await apiPost<{ lesson: StudioLesson }>(`/mentor/courses/${courseId}/lessons/from-requirement`, {
            requirementId: reqId,
            title: reqTitle,
          })).lesson;

      setActiveLessonId(lesson.id);
      setEditorKind(kind);
      if (kind === "reading") {
        setReadingDoc(
          (lesson.readingContent?.draftJson ??
            lesson.readingContent?.richJson ?? { type: "doc", content: [{ type: "paragraph" }] }) as Record<string, unknown>,
        );
      } else if (kind === "video") {
        setVideoMode(lesson.videoContent?.sourceType ?? "EXTERNAL_EMBED");
        setVideoUrl(lesson.videoContent?.externalUrl ?? "");
        setVideoDuration(lesson.videoContent?.durationSeconds ?? 600);
        setVideoTranscript(lesson.videoContent?.transcriptText ?? "");
      } else {
        setSessTitle(lesson.title);
      }
      if (!existing) await load();
    } catch (e) {
      notifyError(describeError(e, "Could not open lesson editor."));
    } finally {
      setBusy(false);
    }
  }

  async function saveReading(mode: "draft" | "publish") {
    if (!activeLessonId) return;
    if (mode === "publish") setBusy(true);
    try {
      await apiPut(`/mentor/lessons/${activeLessonId}/reading`, {
        richJson: readingDoc,
        mode,
      });
      if (mode === "publish") {
        notifySuccess("Rich reading published to course version.");
        setEditorKind(null);
        await load();
      }
    } catch (e) {
      if (mode === "publish") notifyError(describeError(e, "Could not publish reading."));
    } finally {
      if (mode === "publish") setBusy(false);
    }
  }

  async function saveVideo(e: React.FormEvent) {
    e.preventDefault();
    if (!activeLessonId) return;
    setBusy(true);
    try {
      let uploadedPath: string | null = null;
      if (videoMode === "UPLOAD") {
        if (!videoFile) return notifyError("Select an MP4 or WebM video file.");
        const sig = await apiPost<{ uploadUrl: string; storagePath: string }>(`/mentor/lessons/${activeLessonId}/video/sign`, {
          filename: videoFile.name,
          sizeBytes: videoFile.size,
        });
        const up = await fetch(sig.uploadUrl, { method: "PUT", body: videoFile, headers: { "Content-Type": videoFile.type || "video/mp4" } });
        if (!up.ok) throw new Error("Storage upload failed");
        uploadedPath = sig.storagePath;
      }
      await apiPut(`/mentor/lessons/${activeLessonId}/video`, {
        sourceType: videoMode,
        videoPath: videoMode === "UPLOAD" ? uploadedPath : null,
        externalUrl: videoMode === "EXTERNAL_EMBED" ? videoUrl.trim() : null,
        durationSeconds: Number(videoDuration) || 600,
        transcriptText: videoTranscript || null,
      });
      notifySuccess("Video lesson saved.");
      setEditorKind(null);
      setVideoFile(null);
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not save video."));
    } finally {
      setBusy(false);
    }
  }

  async function saveSession(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiPost(`/courses/${courseId}/meetings`, {
        title: sessTitle.trim() || "Live Cohort Session",
        scheduledAt: new Date(sessAt).toISOString(),
        durationMin: 60,
        meetingUrl: sessUrl.trim() || null,
        isLinkShared: true,
        meetingKind: sessKind === "DOUBT_SESSION" ? "DOUBT_SESSION" : "LIVE_CLASS",
        courseVersionId: data?.courseVersion?.id ?? null,
        lessonId: activeLessonId,
      });
      notifySuccess("Live/Doubt session scheduled.");
      setEditorKind(null);
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not schedule session."));
    } finally {
      setBusy(false);
    }
  }

  async function saveIntro(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiPut(`/mentor/courses/${courseId}/intro`, {
        welcomeMessage: welcomeMsg.trim(),
        mentorBio: mentorBio.trim() || null,
        introVideoUrl: introVideoUrl.trim() || null,
        howToUse: howToUse.trim() || null,
        requiredTools: toolsText.split(",").map((s) => s.trim()).filter(Boolean),
      });
      notifySuccess("Course orientation saved.");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not save orientation."));
    } finally {
      setBusy(false);
    }
  }

  async function createAssignment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiPost(`/mentor/courses/${courseId}/assignments`, {
        title: aTitle.trim(),
        description: aProblem.trim().slice(0, 300),
        problemStatement: aProblem.trim(),
        instructions: aInstructions.trim(),
        maxMarks: aMarks,
        blueprintRequirementId: aReqId || null,
        allowedFormats: ["TEXT", "FILE", "URL", "GITHUB_REPO"],
        rubric: {
          title: `${aTitle.trim()} Rubric`,
          passingScorePct: 60,
          maxScore: aMarks,
          criteria: [
            { name: "Correctness & Approach", weightPct: 60, maxScore: 10 },
            { name: "Clarity & Presentation", weightPct: 40, maxScore: 10 },
          ],
        },
      });
      notifySuccess("Assignment created with weighted rubric.");
      setATitle("");
      setAProblem("");
      setAInstructions("");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not create assignment."));
    } finally {
      setBusy(false);
    }
  }

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    const totalWeight = pCriteria.reduce((s, c) => s + Number(c.weightPct), 0);
    if (Math.abs(totalWeight - 100) > 0.05) {
      return notifyError(`Rubric weights must equal 100% (currently ${totalWeight}%).`);
    }
    setBusy(true);
    try {
      const domainFields =
        pDomainType === "SOFTWARE"
          ? [
              { key: "repoUrl", label: "GitHub Repository URL", kind: "GITHUB_REPO", required: true },
              { key: "demoUrl", label: "Deployed Demo / Walkthrough URL", kind: "URL", required: false },
            ]
          : pDomainType === "DESIGN"
            ? [
                { key: "designUrl", label: "Figma / Design File Link", kind: "URL", required: true },
                { key: "presentation", label: "Case Study Slides", kind: "PRESENTATION", required: true },
              ]
            : [
                { key: "artifactUrl", label: "Supporting Portfolio / Observation Link", kind: "URL", required: false },
              ];

      await apiPost(`/mentor/courses/${courseId}/projects`, {
        title: pTitle.trim(),
        overview: pOverview.trim(),
        problemStatement: pProblem.trim(),
        difficulty: "CAPSTONE",
        estimatedHours: 8,
        domainSubmissionSchemaJson: { domainType: pDomainType, fields: domainFields },
        milestones: pMilestones,
        rubric: {
          title: `${pTitle.trim()} Evaluation Rubric`,
          passingScorePct: 60,
          maxScore: 100,
          criteria: pCriteria,
        },
      });
      notifySuccess("Professional project & rubric created.");
      setPTitle("");
      setPOverview("");
      setPProblem("");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not create project."));
    } finally {
      setBusy(false);
    }
  }

  async function submitForApproval() {
    setBusy(true);
    try {
      await apiPost(`/mentor/courses/${courseId}/submit-for-review`, {});
      notifySuccess("Submitted course to Admin Review Workbench!");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not submit for review."));
    } finally {
      setBusy(false);
    }
  }

  async function submitEvaluation(decision: "GRADED" | "ACCEPTED" | "REVISION_REQUESTED") {
    if (!gradeTarget || gradeFeedback.trim().length < 3) return notifyError("Provide constructive mentor feedback.");
    setBusy(true);
    try {
      await apiPost(`/mentor/submissions/${gradeTarget.kind}/${gradeTarget.id}/evaluate`, {
        decision,
        feedback: gradeFeedback.trim(),
        manualScore: gradeScore,
      });
      notifySuccess("Evaluation recorded and learner notified.");
      setGradeTarget(null);
      setGradeFeedback("");
      await load();
    } catch (e) {
      notifyError(describeError(e, "Could not save evaluation."));
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner label="Loading Mentor Creation Studio…" />;
  if (error || !data) return <ErrorState message={error ?? "Unavailable"} onRetry={() => void load()} />;

  if (data.pendingAcceptance) {
    return (
      <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-6 space-y-4">
        <h2 className="font-display text-xl font-semibold text-ink-900">
          Mentor Blueprint Invitation: {data.course.title}
        </h2>
        <p className="text-sm text-slate-700">{data.course.description}</p>
        {data.blueprintVersion && (
          <p className="text-xs text-slate-600">
            Includes {data.blueprintVersion.weeks.length} structured week(s) ready for authoring.
          </p>
        )}
        <div className="flex flex-wrap gap-3 pt-2">
          <Button type="button" loading={busy} onClick={() => void respondOffer("ACCEPT")}>
            Accept Course Assignment & Unlock Studio
          </Button>
          <Button type="button" variant="ghost" loading={busy} onClick={() => void respondOffer("DECLINE")}>
            Decline
          </Button>
        </div>
      </div>
    );
  }

  const compliance = data.compliance;
  const openComments = data.courseVersion?.reviews[0]?.comments.filter((c) => !c.isResolved) ?? [];
  const allRequirements = (data.blueprintVersion?.weeks ?? []).flatMap((w) =>
    w.modules.flatMap((m) => m.requirements.map((r) => ({ id: r.id!, label: `${w.title} · ${r.title}` }))),
  );

  return (
    <div className="space-y-6">
      {/* Studio Top Bar: Blueprint Compliance + Submit for Review */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-ink-900">Course Creation Studio</h2>
            <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-800">
              {data.course.lifecycleStatus.replace(/_/g, " ")}
            </span>
            {compliance && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                Blueprint compliance: {compliance.completionPct}% ({compliance.fulfilledCount}/{compliance.totalRequirements})
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600">
            Fulfill every mandatory blueprint item using rich readings, videos, sessions, assignments, and milestone projects.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href={`/learn/${data.course.slug}`} className={buttonClass("secondary", "sm")}>
            Preview Learner Player
          </Link>
          <Button
            type="button"
            size="sm"
            loading={busy}
            disabled={!compliance?.canSubmitForReview}
            onClick={() => void submitForApproval()}
            className="gap-1"
          >
            <PublishIcon fontSize="inherit" /> Submit for review
          </Button>
        </div>
      </div>

      {/* Reviewer Feedback Banner if Changes Requested */}
      {openComments.length > 0 && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 space-y-2">
          <p className="text-sm font-semibold text-amber-900">Admin Reviewer Feedback ({openComments.length} open)</p>
          <ul className="space-y-2 text-xs">
            {openComments.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white p-2.5 border border-amber-200">
                <span>
                  <strong className="mr-1.5">[{c.severity} · {c.targetType}]</strong>
                  {c.comment}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void apiPost(`/mentor/review-comments/${c.id}/resolve`, { note: "Fixed in studio" }).then(() => {
                      notifySuccess("Marked resolved.");
                      void load();
                    })
                  }
                >
                  Mark resolved
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Navigation Tabs (Horizontally scrollable on mobile) */}
      <nav aria-label="Mentor Studio sections" className="flex gap-1 overflow-x-auto rounded-xl border border-slate-200 bg-white p-1">
        {[
          { key: "curriculum" as StudioTab, label: "Guided Blueprint Checklist", icon: <CheckCircle fontSize="inherit" /> },
          { key: "intro" as StudioTab, label: "Orientation & Intro", icon: <Article fontSize="inherit" /> },
          { key: "assignments" as StudioTab, label: `Assignments (${data.courseVersion?.assignments.length ?? 0})`, icon: <AssignmentTurnedIn fontSize="inherit" /> },
          { key: "projects" as StudioTab, label: `Projects (${data.courseVersion?.projects.length ?? 0})`, icon: <Architecture fontSize="inherit" /> },
          { key: "grading" as StudioTab, label: "Grading Queue", icon: <CheckCircle fontSize="inherit" /> },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.key ? "bg-brand-600 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </nav>

      {/* Active Rich Editor Modal/Drawer Panel */}
      {editorKind && activeLessonId && (
        <div className="rounded-xl border border-brand-200 bg-white p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="font-semibold text-sm text-ink-900">
              {editorKind === "reading" ? "Rich-Text Reading Editor" : editorKind === "video" ? "Video Content Studio" : "Schedule Live / Doubt Session"}
            </h3>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditorKind(null)}>Close</Button>
          </div>

          {editorKind === "reading" && (
            <div className="space-y-3">
              <RichTextEditor
                initialJson={readingDoc}
                onChange={setReadingDoc}
                onAutosave={async (doc) => {
                  await apiPut(`/mentor/lessons/${activeLessonId}/reading`, { richJson: doc, mode: "draft" });
                }}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => void saveReading("draft")}>Save draft</Button>
                <Button type="button" size="sm" loading={busy} onClick={() => void saveReading("publish")}>Publish reading revision</Button>
              </div>
            </div>
          )}

          {editorKind === "video" && (
            <form onSubmit={saveVideo} className="space-y-3">
              <div className="flex gap-2">
                <Button type="button" size="sm" variant={videoMode === "EXTERNAL_EMBED" ? "primary" : "secondary"} onClick={() => setVideoMode("EXTERNAL_EMBED")}>External URL / Embed</Button>
                <Button type="button" size="sm" variant={videoMode === "UPLOAD" ? "primary" : "secondary"} onClick={() => setVideoMode("UPLOAD")}>Upload Video File</Button>
              </div>
              {videoMode === "EXTERNAL_EMBED" ? (
                <Input type="url" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://youtube.com/... or https://vimeo.com/..." required />
              ) : (
                <input type="file" accept="video/mp4,video/webm" onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)} className="block w-full text-xs" />
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Duration (seconds)</label>
                  <Input type="number" min={10} value={videoDuration} onChange={(e) => setVideoDuration(Number(e.target.value) || 600)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Transcript (optional)</label>
                <textarea rows={4} value={videoTranscript} onChange={(e) => setVideoTranscript(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
              </div>
              <Button type="submit" size="sm" loading={busy}>Save & publish video</Button>
            </form>
          )}

          {editorKind === "session" && (
            <form onSubmit={saveSession} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <Input value={sessTitle} onChange={(e) => setSessTitle(e.target.value)} placeholder="Session title" required />
                <Select value={sessKind} onChange={(e) => setSessKind(e.target.value as "LIVE_SESSION" | "DOUBT_SESSION")}>
                  <option value="LIVE_SESSION">Live Class</option>
                  <option value="DOUBT_SESSION">Doubt Clinic</option>
                </Select>
                <Input type="datetime-local" value={sessAt} onChange={(e) => setSessAt(e.target.value)} required />
              </div>
              <Input type="url" value={sessUrl} onChange={(e) => setSessUrl(e.target.value)} placeholder="https://meet.google.com/... (join link)" />
              <Button type="submit" size="sm" loading={busy}>Schedule session</Button>
            </form>
          )}
        </div>
      )}

      {/* Tab 1: Guided Blueprint Checklist */}
      {tab === "curriculum" && compliance && (
        <div className="space-y-3">
          {compliance.items.map((item) => (
            <div key={item.requirementId} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">{item.weekTitle} · {item.moduleTitle}</p>
                  <h4 className="font-semibold text-sm text-ink-900">{item.title}</h4>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Required: {item.requiredContentTypes.join(", ")} · {item.isMandatory ? "Mandatory" : "Optional"}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  item.fulfilmentStatus === "FULFILLED" ? "bg-emerald-50 text-emerald-800" :
                  item.fulfilmentStatus === "EXEMPTED" ? "bg-amber-50 text-amber-800" :
                  "bg-red-50 text-red-700"
                }`}>
                  {item.fulfilmentStatus === "FULFILLED" ? "Fulfilled" : item.fulfilmentStatus === "EXEMPTED" ? "Exempted" : "Action needed"}
                </span>
              </div>

              {item.missingItems.length > 0 && (
                <p className="flex items-center gap-1.5 text-xs text-amber-800">
                  <WarningAmber fontSize="inherit" /> Missing: {item.missingItems.join(", ")}
                </p>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {item.requiredContentTypes.includes("INTRODUCTION") && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => setTab("intro")}>Edit Orientation</Button>
                )}
                {(item.requiredContentTypes.includes("READING") || item.requiredContentTypes.includes("INTRODUCTION")) && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => void openRequirementEditor(item.requirementId, item.title, "reading")} className="gap-1">
                    <Article fontSize="inherit" /> Write Rich Reading
                  </Button>
                )}
                {item.requiredContentTypes.includes("VIDEO") && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => void openRequirementEditor(item.requirementId, item.title, "video")} className="gap-1">
                    <Movie fontSize="inherit" /> Add Video Lesson
                  </Button>
                )}
                {(item.requiredContentTypes.includes("LIVE_SESSION") || item.requiredContentTypes.includes("DOUBT_SESSION")) && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => void openRequirementEditor(item.requirementId, item.title, "session")} className="gap-1">
                    <Event fontSize="inherit" /> Schedule Session
                  </Button>
                )}
                {(item.requiredContentTypes.includes("ASSIGNMENT") || item.requiredContentTypes.includes("PRACTICAL_EXERCISE")) && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => { setAReqId(item.requirementId); setTab("assignments"); }}>
                    Create Assignment
                  </Button>
                )}
                {item.requiredContentTypes.includes("PROJECT") && (
                  <Button type="button" size="sm" variant="secondary" onClick={() => setTab("projects")}>
                    Build Capstone Project
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab 2: Orientation & Intro Builder */}
      {tab === "intro" && (
        <form onSubmit={saveIntro} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h3 className="text-sm font-semibold text-ink-900">Orientation & Welcome Experience</h3>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Welcome message & course overview</label>
            <textarea rows={4} value={welcomeMsg} onChange={(e) => setWelcomeMsg(e.target.value)} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Mentor introduction bio</label>
              <textarea rows={3} value={mentorBio} onChange={(e) => setMentorBio(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">How to navigate & succeed in this course</label>
              <textarea rows={3} value={howToUse} onChange={(e) => setHowToUse(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Introductory video URL (optional)</label>
              <Input type="url" value={introVideoUrl} onChange={(e) => setIntroVideoUrl(e.target.value)} placeholder="https://…" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Required tools (comma-separated)</label>
              <Input value={toolsText} onChange={(e) => setToolsText(e.target.value)} placeholder="VS Code, Notebook, Figma" />
            </div>
          </div>
          <Button type="submit" size="sm" loading={busy}>Save orientation</Button>
        </form>
      )}

      {/* Tab 3: Assignment Builder */}
      {tab === "assignments" && (
        <div className="space-y-4">
          <form onSubmit={createAssignment} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-semibold text-ink-900">Create Assignment</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <Input value={aTitle} onChange={(e) => setATitle(e.target.value)} placeholder="Assignment title" required />
              <Input type="number" min={10} max={500} value={aMarks} onChange={(e) => setAMarks(Number(e.target.value) || 100)} placeholder="Max marks" />
              <Select value={aReqId} onChange={(e) => setAReqId(e.target.value)}>
                <option value="">Map to blueprint unit (optional)</option>
                {allRequirements.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
              </Select>
            </div>
            <textarea rows={3} value={aProblem} onChange={(e) => setAProblem(e.target.value)} placeholder="Problem statement…" required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <textarea rows={3} value={aInstructions} onChange={(e) => setAInstructions(e.target.value)} placeholder="Step-by-step instructions & acceptance criteria…" required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <Button type="submit" size="sm" loading={busy} className="gap-1"><Add fontSize="inherit" /> Create assignment</Button>
          </form>

          <div className="space-y-2">
            {(data.courseVersion?.assignments ?? []).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs">
                <div>
                  <p className="font-semibold text-sm text-ink-900">{a.title}</p>
                  <p className="text-slate-600">{a.maxMarks} marks · Formats: {a.allowedFormats.join(", ")} · {a._count.submissions} submissions</p>
                </div>
                <button type="button" onClick={() => void apiDelete(`/mentor/assignments/${a.id}`).then(load)} className="text-slate-400 hover:text-red-600">
                  <Delete fontSize="small" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 4: Domain-Adaptable Professional Project Builder */}
      {tab === "projects" && (
        <div className="space-y-4">
          <form onSubmit={createProject} className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-semibold text-ink-900">Build Professional Milestone Project</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Project title" required />
              <Select value={pDomainType} onChange={(e) => setPDomainType(e.target.value as typeof pDomainType)}>
                <option value="GENERAL">General / Multi-disciplinary</option>
                <option value="SOFTWARE">Software & Engineering (GitHub + Demo)</option>
                <option value="DESIGN">Design & UX (Figma + Case Study)</option>
                <option value="AGRICULTURE">Agriculture & Field Science (Field Logs + Photos)</option>
                <option value="CREATIVE">Creative / Media (Portfolio + Video Demo)</option>
                <option value="RESEARCH">Research & Analysis (Paper + Dataset)</option>
              </Select>
            </div>
            <textarea rows={2} value={pOverview} onChange={(e) => setPOverview(e.target.value)} placeholder="Executive project overview…" required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <textarea rows={3} value={pProblem} onChange={(e) => setPProblem(e.target.value)} placeholder="Real-world problem statement & target audience…" required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink-900">Progressive Milestones</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPMilestones((ms) => [...ms, { title: `Milestone ${ms.length + 1}`, instructions: "Submit milestone deliverables.", deliverables: ["Deliverable"], isRequired: true }])}
                >
                  + Add milestone
                </Button>
              </div>
              {pMilestones.map((m, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-2">
                  <Input value={m.title} onChange={(e) => setPMilestones((ms) => ms.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))} />
                  <Input value={m.instructions} onChange={(e) => setPMilestones((ms) => ms.map((x, i) => (i === idx ? { ...x, instructions: e.target.value } : x)))} />
                </div>
              ))}
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <span className="text-xs font-semibold text-ink-900">Weighted Evaluation Rubric (must sum to 100%)</span>
              {pCriteria.map((c, idx) => (
                <div key={idx} className="grid gap-2 sm:grid-cols-3">
                  <Input value={c.name} onChange={(e) => setPCriteria((cs) => cs.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))} />
                  <Input type="number" min={1} max={100} value={c.weightPct} onChange={(e) => setPCriteria((cs) => cs.map((x, i) => (i === idx ? { ...x, weightPct: Number(e.target.value) || 0 } : x)))} />
                  <Input type="number" min={1} max={100} value={c.maxScore} onChange={(e) => setPCriteria((cs) => cs.map((x, i) => (i === idx ? { ...x, maxScore: Number(e.target.value) || 10 } : x)))} />
                </div>
              ))}
            </div>
            <Button type="submit" size="sm" loading={busy}>Save project & rubric</Button>
          </form>

          {(data.courseVersion?.projects ?? []).map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-xs">
              <div>
                <p className="font-semibold text-sm text-ink-900">{p.title}</p>
                <p className="text-slate-600">{p.milestones.length} milestones · {p.rubric?.criteria.length ?? 0} criteria · {p._count.submissions} submissions</p>
              </div>
              <button type="button" onClick={() => void apiDelete(`/mentor/projects/${p.id}`).then(load)} className="text-slate-400 hover:text-red-600">
                <Delete fontSize="small" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Tab 5: Submission Review Queue */}
      {tab === "grading" && submissions && (
        <div className="space-y-4">
          {gradeTarget && (
            <div className="rounded-xl border border-brand-300 bg-brand-50/40 p-4 space-y-3">
              <p className="text-sm font-semibold text-ink-900">Evaluate {gradeTarget.kind} submission</p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Score (out of {gradeTarget.maxMarks})</label>
                  <Input type="number" min={0} max={gradeTarget.maxMarks} value={gradeScore} onChange={(e) => setGradeScore(Number(e.target.value) || 0)} />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-semibold">Feedback</label>
                  <Input value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} placeholder="Actionable strengths & next steps…" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={() => void submitEvaluation("ACCEPTED")} loading={busy}>Accept / Pass</Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => void submitEvaluation("REVISION_REQUESTED")} loading={busy}>Request revision</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setGradeTarget(null)}>Cancel</Button>
              </div>
            </div>
          )}

          {submissions.assignmentSubmissions.length === 0 && submissions.projectSubmissions.length === 0 ? (
            <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">No learner submissions received yet.</p>
          ) : (
            <div className="space-y-2">
              {submissions.assignmentSubmissions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink-900">
                      Assignment: {s.assignment.title} · {s.learnerParticipant.user.firstName} {s.learnerParticipant.user.lastName}
                    </p>
                    <p className="text-slate-600">Attempt #{s.attemptNumber} · Status: <strong>{s.status}</strong> {s.score != null && `· Score: ${s.score}/${s.assignment.maxMarks}`}</p>
                    {s.textContent && <p className="mt-1 line-clamp-2 text-slate-700">{s.textContent}</p>}
                  </div>
                  <Button type="button" size="sm" variant="secondary" onClick={() => { setGradeTarget({ kind: "assignment", id: s.id, maxMarks: s.assignment.maxMarks }); setGradeScore(s.assignment.maxMarks); }}>
                    Evaluate
                  </Button>
                </div>
              ))}
              {submissions.projectSubmissions.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 text-xs">
                  <div>
                    <p className="font-semibold text-ink-900">
                      Project: {s.project.title} {s.milestone ? `(${s.milestone.title})` : "(Final Capstone)"} · {s.learnerParticipant.user.firstName} {s.learnerParticipant.user.lastName}
                    </p>
                    <p className="text-slate-600">Status: <strong>{s.status}</strong> {s.weightedScore != null && `· ${s.weightedScore}%`}</p>
                    {s.notes && <p className="mt-1 line-clamp-2 text-slate-700">{s.notes}</p>}
                  </div>
                  <Button type="button" size="sm" variant="secondary" onClick={() => { setGradeTarget({ kind: "project", id: s.id, maxMarks: 100 }); setGradeScore(85); }}>
                    Review rubric
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
