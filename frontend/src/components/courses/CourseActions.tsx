"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import FavoriteBorder from "@mui/icons-material/FavoriteBorder";
import Favorite from "@mui/icons-material/Favorite";
import CheckCircle from "@mui/icons-material/CheckCircle";
import AttachFile from "@mui/icons-material/AttachFile";
import Button from "@/components/ui/Button";
import LinkButton from "@/components/ui/LinkButton";
import PayButton from "@/components/ui/PayButton";
import FlipClock from "@/components/ui/FlipClock";
import Dropzone from "@/components/ui/Dropzone";
import { api, apiPost, ApiError } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";
import { notifyError, notifyLoading, notifySuccess } from "@/lib/notify";
import { WISHLIST_CHANGED_EVENT } from "@/components/app/WishlistView";
import { trackEvent } from "@/lib/analytics";
import type { Me } from "@/lib/app-types";
import type { CourseDetailResponse, CourseMentor } from "@/lib/types";

const APP_STATUS: Record<string, string> = {
  SUBMITTED: "In Review",
  UNDER_REVIEW: "In Review",
  INTERVIEW_SCHEDULED: "Interview scheduled",
  ACCEPTED: "Accepted",
  REJECTED: "Not accepted",
};

const MAX_RESUME_BYTES = 5 * 1024 * 1024;
const ALLOWED_RESUME_TYPE = /^(application|image|text)\//;

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

export default function CourseActions({
  courseId,
  slug,
  pricePaise,
  currency,
  mentors = [],
}: {
  courseId: string;
  slug: string;
  pricePaise: number;
  currency: string;
  mentors?: CourseMentor[];
}) {
  const router = useRouter();
  const loginHref = `/login?next=${encodeURIComponent(`/courses/${slug}`)}`;

  const [ready, setReady] = useState(false);
  const [authed, setAuthed] = useState(false);
  const [me, setMe] = useState<Me | null>(null);
  const [liveMentors, setLiveMentors] = useState<CourseMentor[]>(mentors);
  const [selectedMentorId, setSelectedMentorId] = useState<string | null>(() => {
    const open = mentors.filter((m) => m.free > 0);
    return open.length === 1 ? open[0].user.id : null;
  });

  const [participation, setParticipation] = useState<CourseDetailResponse["myParticipation"]>(null);
  const [application, setApplication] = useState<CourseDetailResponse["myApplication"]>(null);
  const [wishlist, setWishlist] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [wishPending, setWishPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Inline Mentor Application state inside course rail
  const [applyOpen, setApplyOpen] = useState(false);
  const [qualification, setQualification] = useState("");
  const [message, setMessage] = useState("");
  const [useProfileResume, setUseProfileResume] = useState(false);
  const [resume, setResume] = useState<File | null>(null);
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  useEffect(() => {
    trackEvent("course_view", {
      course_id: courseId,
      course_slug: slug,
      price_paise: pricePaise,
      currency,
    });
  }, [courseId, slug, pricePaise, currency]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await getSupabase().auth.getSession();
      const signedIn = Boolean(data.session);
      if (alive) setAuthed(signedIn);
      try {
        const [d, meRes] = await Promise.all([
          api<CourseDetailResponse>(`/courses/${slug}`, { method: "GET" }),
          signedIn ? api<{ user: Me }>("/auth/me", { method: "GET" }).catch(() => null) : Promise.resolve(null),
        ]);
        if (!alive) return;
        setParticipation(d.myParticipation);
        setApplication(d.myApplication);
        setWishlist(d.myWishlist);
        if (d.course?.mentors) {
          setLiveMentors(d.course.mentors);
          setSelectedMentorId((cur) => {
            if (cur && d.course.mentors.some((m) => m.user.id === cur && m.free > 0)) return cur;
            const open = d.course.mentors.filter((m) => m.free > 0);
            return open.length === 1 ? open[0].user.id : null;
          });
        }
        if (meRes?.user) {
          setMe(meRes.user);
          if (meRes.user.resumeName) setUseProfileResume(true);
        }
      } catch {
        // Fall back to anonymous state; public course page still renders.
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);

  const availableMentors = liveMentors.filter((m) => m.free > 0);
  const needsMentorChoice = availableMentors.length > 0 && !selectedMentorId;

  async function enrolFree() {
    if (needsMentorChoice) {
      setError("Select a mentor first before enrolling.");
      return;
    }
    setEnrolling(true);
    setError(null);
    try {
      await api(`/courses/${courseId}/enroll`, {
        method: "POST",
        body: selectedMentorId ? { mentorUserId: selectedMentorId } : {},
      });
      const d = await api<CourseDetailResponse>(`/courses/${slug}`, { method: "GET" });
      setParticipation(d.myParticipation);
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Enrolment failed. Please try again.");
    } finally {
      setEnrolling(false);
    }
  }

  async function toggleWishlist() {
    if (!authed) {
      router.push(loginHref);
      return;
    }
    const next = !wishlist;
    setWishPending(true);
    setError(null);
    const toastId = notifyLoading(next ? "Adding to wishlist…" : "Removing from wishlist…");
    try {
      if (!next) await api(`/wishlist/${courseId}`, { method: "DELETE" });
      else await api(`/wishlist/${courseId}`, { method: "POST" });
      setWishlist(next);
      notifySuccess(next ? "Added to your wishlist." : "Removed from your wishlist.", toastId);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(WISHLIST_CHANGED_EVENT));
      }
      router.refresh();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : "Could not update your wishlist.";
      notifyError(msg, toastId);
      setError(msg);
    } finally {
      setWishPending(false);
    }
  }

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (applyBusy) return;
    setApplyError(null);

    if (qualification.trim().length < 10) {
      setApplyError("Describe your qualification (at least 10 characters).");
      return;
    }
    if (!useProfileResume) {
      if (!resume) {
        setApplyError("Attach your resume or upload one in Settings first.");
        return;
      }
      if (!ALLOWED_RESUME_TYPE.test(resume.type)) {
        setApplyError("Use a PDF, DOC, DOCX, TXT, or image file.");
        return;
      }
      if (resume.size > MAX_RESUME_BYTES) {
        setApplyError("Resume must be 5 MB or smaller.");
        return;
      }
    }

    setApplyBusy(true);
    try {
      const payload: Record<string, unknown> = {
        courseId,
        qualification: qualification.trim(),
        message: message.trim() || undefined,
      };
      if (useProfileResume && me?.resumeName) {
        payload.useProfileResume = true;
      } else if (resume) {
        payload.resume = {
          name: resume.name,
          type: resume.type || "application/octet-stream",
          data: await fileToBase64(resume),
        };
      }
      await apiPost("/applications", payload);
      const d = await api<CourseDetailResponse>(`/courses/${slug}`, { method: "GET" });
      setApplication(d.myApplication);
      setApplyOpen(false);
    } catch (err) {
      setApplyError(err instanceof ApiError ? err.message : "Could not submit your application.");
    } finally {
      setApplyBusy(false);
    }
  }

  const isLearner = participation?.role === "LEARNER";
  const isMentor = participation?.role === "MENTOR";
  const isPaid = pricePaise > 0;
  const canApplyToMentor = ready && !isLearner && !isMentor && (!application || application.status === "REJECTED");

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="font-display text-2xl font-semibold text-ink-900">{formatPrice(pricePaise, currency)}</p>
      <p className="mt-1 text-sm text-ink-600">{isPaid ? "One-time payment" : "No payment required"}</p>

      {/* Inline Mentor Selector when mentors are assigned */}
      {ready && !isLearner && !isMentor && liveMentors.length > 0 && (
        <div className="mt-4 rounded-xl border border-rule bg-paper p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-2">
            {liveMentors.length > 1 ? "Select your mentor" : "Assigned mentor"}
          </p>
          <ul className="mt-2.5 space-y-2">
            {liveMentors.map((m) => {
              const full = m.free <= 0;
              const selected = selectedMentorId === m.user.id;
              return (
                <li key={m.user.id}>
                  <button
                    type="button"
                    disabled={full}
                    aria-pressed={selected}
                    onClick={() => setSelectedMentorId(m.user.id)}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition",
                      selected
                        ? "border-brand-600 bg-brand-50 text-ink ring-1 ring-brand-500"
                        : "border-rule bg-[#ffffff] text-ink-2 hover:border-brand-300",
                      full && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <span className="min-w-0 truncate font-semibold text-ink">
                      {m.user.firstName} {m.user.lastName}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span className={cn("font-medium", full ? "text-slate-400" : "text-brand-700")}>
                        {full ? "Full" : `${m.free} left`}
                      </span>
                      {selected && <CheckCircle className="text-brand-700" sx={{ fontSize: 15 }} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="mt-5 space-y-3">
        {!ready ? (
          <Button className="w-full" disabled>
            Loading…
          </Button>
        ) : isLearner ? (
          <LinkButton href={`/dashboard/courses/${slug}`} className="w-full">
            Continue learning
          </LinkButton>
        ) : isMentor ? (
          <>
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-ink-700">
              You mentor this course.
            </p>
            <LinkButton href={`/dashboard/mentor/courses/${slug}`} variant="secondary" className="w-full">
              Open teaching workspace
            </LinkButton>
          </>
        ) : application && application.status !== "REJECTED" ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium text-ink-500">Mentor application</p>
            <p className="mt-1 text-sm font-semibold text-ink-900">
              {APP_STATUS[application.status] ?? application.status}
            </p>

            {application.status === "INTERVIEW_SCHEDULED" ? (
              <div className="mt-2.5 space-y-2">
                {application.interviewAt && (
                  <p className="text-sm text-ink-600">
                    {new Date(application.interviewAt).toLocaleString(undefined, {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                )}
                {application.interviewAt && <FlipClock to={application.interviewAt} label="Starts in" />}
                {application.interviewUrl && (
                  <a
                    href={application.interviewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40"
                  >
                    Join interview
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-600">
                Your application is In Review. You&apos;ll see updates here and on your Mentor dashboard once Admin decides.
              </p>
            )}
          </div>
        ) : !authed ? (
          <LinkButton href={loginHref} className="w-full">
            Sign in to enroll
          </LinkButton>
        ) : isPaid ? (
          <PayButton
            disabled={needsMentorChoice}
            onClick={() =>
              router.push(
                `/checkout?course=${encodeURIComponent(slug)}${
                  selectedMentorId ? `&mentor=${encodeURIComponent(selectedMentorId)}` : ""
                }`,
              )
            }
          >
            {needsMentorChoice ? "Select a mentor above" : "Pay & Join"}
          </PayButton>
        ) : (
          <PayButton loading={enrolling} disabled={needsMentorChoice} onClick={() => void enrolFree()}>
            {needsMentorChoice ? "Select a mentor above" : "Join for free"}
          </PayButton>
        )}

        {canApplyToMentor && (
          <div className="pt-1">
            {!authed ? (
              <LinkButton href={loginHref} variant="secondary" className="w-full">
                Sign in to apply as mentor
              </LinkButton>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setApplyOpen((v) => !v)}
                  aria-expanded={applyOpen}
                  className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-ink-700 transition hover:bg-slate-50"
                >
                  {applyOpen
                    ? "Close mentor application"
                    : application?.status === "REJECTED"
                      ? "Re-apply to mentor"
                      : "Apply to mentor this course"}
                </button>

                {applyOpen && (
                  <form
                    onSubmit={(e) => void submitApplication(e)}
                    className="mt-3 space-y-3 rounded-xl border border-rule bg-paper p-3.5"
                  >
                    <p className="text-xs font-semibold text-ink">
                      Apply directly for this course
                    </p>
                    <div>
                      <label htmlFor="course-qual" className="block text-xs font-medium text-ink-2">
                        Why are you qualified to mentor this course?
                      </label>
                      <textarea
                        id="course-qual"
                        rows={3}
                        value={qualification}
                        onChange={(e) => setQualification(e.target.value)}
                        placeholder="Share relevant experience, projects, or teaching background..."
                        className="mt-1 w-full rounded-lg border border-rule bg-[#ffffff] px-3 py-2 text-xs text-ink focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="course-msg" className="block text-xs font-medium text-ink-2">
                        Teaching approach (optional)
                      </label>
                      <input
                        id="course-msg"
                        type="text"
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Weekly availability or coaching style"
                        className="mt-1 h-9 w-full rounded-lg border border-rule bg-[#ffffff] px-3 text-xs text-ink focus:border-brand-600 focus:outline-none"
                      />
                    </div>

                    {me?.resumeName ? (
                      <div className="space-y-1.5 rounded-lg border border-brand-200 bg-brand-50/60 p-2.5 text-xs">
                        <label className="flex items-center gap-2 font-medium text-ink">
                          <input
                            type="checkbox"
                            checked={useProfileResume}
                            onChange={(e) => setUseProfileResume(e.target.checked)}
                          />
                          <span>Use resume from Settings ({me.resumeName})</span>
                        </label>
                      </div>
                    ) : (
                      <p className="text-[11px] text-amber-800">
                        Resume required — upload below or save one permanently in{" "}
                        <Link href="/dashboard/settings" className="font-semibold underline">
                          Settings
                        </Link>
                        .
                      </p>
                    )}

                    {!useProfileResume && (
                      <Dropzone
                        accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                        label={resume ? resume.name : "Upload resume (PDF/DOC, max 5 MB)"}
                        file={resume}
                        icon={<AttachFile fontSize="small" />}
                        onFile={setResume}
                      />
                    )}

                    {applyError && (
                      <p role="alert" className="text-xs font-medium text-red-600">
                        {applyError}
                      </p>
                    )}

                    <Button type="submit" loading={applyBusy} className="w-full" size="sm">
                      Submit mentor application
                    </Button>
                  </form>
                )}
              </>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={toggleWishlist}
          disabled={wishPending || !ready}
          aria-pressed={wishlist}
          className={cn(
            "inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-[15px] font-semibold text-ink-700 transition hover:bg-slate-50",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600/40 disabled:opacity-50",
          )}
        >
          {wishPending ? (
            <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
          ) : wishlist ? (
            <Favorite fontSize="small" className="text-brand-600" />
          ) : (
            <FavoriteBorder fontSize="small" />
          )}
          {wishPending ? (wishlist ? "Removing…" : "Adding…") : wishlist ? "In your wishlist" : "Add to wishlist"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
