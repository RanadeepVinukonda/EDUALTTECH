"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import CheckCircle from "@mui/icons-material/CheckCircle";
import Cancel from "@mui/icons-material/Cancel";
import { apiPatch, ApiError } from "@/lib/api";
import { useAuth } from "@/components/app/AuthProvider";
import { notifyError, notifySuccess } from "@/lib/notify";
import { useUsernameAvailability } from "@/lib/username-bloom";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Spinner from "@/components/ui/Spinner";
import AvatarUploader from "./AvatarUploader";
import ResumeUploader from "./ResumeUploader";
import type { Me } from "@/lib/app-types";

const EDUCATION = ["School", "Undergraduate", "Postgraduate", "Professional", "Other"];
const DRAFT_KEY = "onboarding:draft";
const USERNAME_RE = /^[a-zA-Z0-9_.]{3,30}$/;

type BusyAction = null | "skip-step1" | "continue" | "skip-step2" | "finish";

interface OnboardingDraft {
  step: 0 | 1;
  username: string;
  mobile: string;
  educationLevel: string;
  institution: string;
  fieldOfStudy: string;
  gradYear: string;
  experience: string;
}

function isOnboardingDraft(value: unknown): value is OnboardingDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Record<string, unknown>;
  return (
    (draft.step === 0 || draft.step === 1) &&
    ["username", "mobile", "educationLevel", "institution", "fieldOfStudy", "gradYear", "experience"]
      .every((key) => typeof draft[key] === "string")
  );
}

export default function OnboardingFlow() {
  const { user, loading, updateUser } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [draftReady, setDraftReady] = useState(false);
  const initializedUserId = useRef<string | null>(null);

  // Step 1 fields
  const [username, setUsername] = useState("");
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [mobile, setMobile] = useState("");

  // Step 2 fields
  const [educationLevel, setEducationLevel] = useState("");
  const [institution, setInstitution] = useState("");
  const [fieldOfStudy, setFieldOfStudy] = useState("");
  const [gradYear, setGradYear] = useState("");
  const [experience, setExperience] = useState("");

  const { check: usernameCheck, markTaken } = useUsernameAvailability(username, user?.username);
  const isBusy = busyAction !== null;

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login?next=%2Fonboarding");
      return;
    }
    if (user.onboardingDone) {
      router.replace("/dashboard");
      return;
    }
    if (initializedUserId.current === user.id) return;
    initializedUserId.current = user.id;
    setDraftReady(false);

    const storedDraft = sessionStorage.getItem(`${DRAFT_KEY}:${user.id}`);
    let draft: OnboardingDraft | null = null;
    if (storedDraft) {
      try {
        const parsed: unknown = JSON.parse(storedDraft);
        if (isOnboardingDraft(parsed)) draft = parsed;
        else sessionStorage.removeItem(`${DRAFT_KEY}:${user.id}`);
      } catch {
        sessionStorage.removeItem(`${DRAFT_KEY}:${user.id}`);
      }
    }

    setStep(draft?.step ?? 0);
    setUsername(draft?.username || user.username || "");
    setMobile(draft?.mobile || user.mobile || "");
    setEducationLevel(draft?.educationLevel || user.educationLevel || "");
    setInstitution(draft?.institution || user.institution || "");
    setFieldOfStudy(draft?.fieldOfStudy || user.fieldOfStudy || "");
    setGradYear(draft?.gradYear || (user.gradYear ? String(user.gradYear) : ""));
    setExperience(draft?.experience || user.experience || "");
    setDraftReady(true);
  }, [loading, user, router]);

  useEffect(() => {
    if (!draftReady || !user || user.onboardingDone || initializedUserId.current !== user.id) return;
    const draft: OnboardingDraft = {
      step: step === 1 ? 1 : 0,
      username,
      mobile,
      educationLevel,
      institution,
      fieldOfStudy,
      gradYear,
      experience,
    };
    sessionStorage.setItem(`${DRAFT_KEY}:${user.id}`, JSON.stringify(draft));
  }, [draftReady, user, step, username, mobile, educationLevel, institution, fieldOfStudy, gradYear, experience]);

  function focusUsernameInput() {
    if (typeof document !== "undefined") {
      (document.getElementById("onb-username") as HTMLInputElement | null)?.focus();
    }
  }

  function validateRequiredUsername(): string | null {
    const clean = username.trim().toLowerCase();
    if (!clean) {
      setUsernameError("Choose a username to continue.");
      focusUsernameInput();
      return null;
    }
    if (!USERNAME_RE.test(clean)) {
      setUsernameError("Use 3–30 characters: letters, numbers, _ or .");
      focusUsernameInput();
      return null;
    }
    if (usernameCheck.status === "taken") {
      setUsernameError("That username is taken. Choose another.");
      focusUsernameInput();
      return null;
    }
    setUsernameError(null);
    return clean;
  }

  function validMobileOrUndefined(): string | undefined {
    const clean = mobile.trim();
    return clean.length >= 5 ? clean : undefined;
  }

  async function saveAndContinue() {
    if (!user || isBusy) return;
    const cleanUsername = validateRequiredUsername();
    if (!cleanUsername) return;

    setBusyAction("continue");
    try {
      const mobileVal = validMobileOrUndefined();
      const res = await apiPatch<{ user: Me }>("/auth/me", {
        username: cleanUsername,
        ...(mobileVal ? { mobile: mobileVal } : {}),
      });
      updateUser(res.user);
      setStep(1);
    } catch (err) {
      if (err instanceof ApiError && err.code === "USERNAME_TAKEN") {
        markTaken();
        setUsernameError("That username is taken. Try another.");
        notifyError("That username is taken. Try another.");
      } else {
        notifyError(err instanceof Error ? err.message : "Could not save username.");
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function finishOnboarding(action: "skip-step1" | "skip-step2" | "finish") {
    if (!user || isBusy) return;
    const cleanUsername = validateRequiredUsername();
    if (!cleanUsername) {
      if (step === 1) setStep(0);
      return;
    }

    const skipBackground = action !== "finish";
    const mobileVal = validMobileOrUndefined();
    const rawYear = gradYear.trim();
    const parsedYear = rawYear ? Number(rawYear) : null;
    if (!skipBackground && parsedYear !== null && (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2100)) {
      notifyError("Enter a valid graduation year between 1950 and 2100.");
      return;
    }

    setBusyAction(action);
    try {
      const payload = skipBackground
        ? {
            onboardingDone: true,
            username: cleanUsername,
            ...(mobileVal ? { mobile: mobileVal } : {}),
          }
        : {
            onboardingDone: true,
            username: cleanUsername,
            ...(mobileVal ? { mobile: mobileVal } : {}),
            ...(educationLevel ? { educationLevel } : {}),
            ...(institution.trim() ? { institution: institution.trim() } : {}),
            ...(fieldOfStudy.trim() ? { fieldOfStudy: fieldOfStudy.trim() } : {}),
            ...(parsedYear ? { gradYear: parsedYear } : {}),
            ...(experience.trim() ? { experience: experience.trim() } : {}),
          };

      const res = await apiPatch<{ user: Me }>("/auth/me", payload);
      sessionStorage.removeItem(`${DRAFT_KEY}:${user.id}`);
      updateUser(res.user);
      notifySuccess(skipBackground ? "All set — taking you to your dashboard." : "Profile saved!");
      router.replace("/dashboard");
    } catch (err) {
      if (err instanceof ApiError && err.code === "USERNAME_TAKEN") {
        markTaken();
        setUsernameError("That username is taken. Choose another.");
        setStep(0);
        notifyError("That username is taken. Choose another.");
      } else {
        notifyError(err instanceof Error ? err.message : "Could not complete onboarding. Please try again.");
      }
    } finally {
      setBusyAction(null);
    }
  }

  if (loading || !user || !draftReady) {
    return (
      <div className="grid min-h-dvh place-items-center">
        <Spinner />
      </div>
    );
  }

  const effectiveUsernameError = usernameError ?? (usernameCheck.status === "taken" ? usernameCheck.message : null);

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-12">
      <div className="mb-6 flex items-center gap-2" aria-hidden>
        {[0, 1].map((i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand-600" : "bg-slate-200"}`} />
        ))}
      </div>

      {step === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-ink-900">Welcome, {user.firstName}</h1>
          <p className="mt-1 text-sm font-medium text-muted">Step 1 of 2 · Pick your username</p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveAndContinue();
            }}
            className="mt-6 space-y-6"
            noValidate
          >
            <div>
              <label className="mb-2 block text-xs font-medium text-slate-600">
                Profile photo (optional)
              </label>
              <AvatarUploader avatarUrl={user.avatarUrl} firstName={user.firstName} lastName={user.lastName} />
            </div>

            <div>
              <label htmlFor="onb-username" className="mb-1 block text-sm font-semibold text-ink-700">
                Username <span className="text-danger">*</span>
              </label>
              <Input
                id="onb-username"
                required
                aria-required="true"
                value={username}
                maxLength={30}
                error={Boolean(effectiveUsernameError)}
                placeholder="Choose a unique username (e.g. rohan_v)"
                onChange={(e) => {
                  setUsernameError(null);
                  setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""));
                }}
              />
              <div className="mt-1.5 flex min-h-4 items-center gap-1.5 text-xs">
                {effectiveUsernameError ? (
                  <>
                    <Cancel sx={{ fontSize: 14 }} className="shrink-0 text-danger" aria-hidden />
                    <span className="font-medium text-danger">{effectiveUsernameError}</span>
                  </>
                ) : usernameCheck.status === "available" ? (
                  <>
                    <CheckCircle sx={{ fontSize: 14 }} className="shrink-0 text-brand-600" aria-hidden />
                    <span className="font-medium text-brand-700">
                      @{username} is available
                    </span>
                  </>
                ) : usernameCheck.status === "checking" ? (
                  <>
                    <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
                    <span className="text-slate-500">{usernameCheck.message}</span>
                  </>
                ) : (
                  <span className="text-slate-500">{usernameCheck.message}</span>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="onb-mobile" className="mb-1 block text-sm font-semibold text-ink-700">
                Mobile number (optional)
              </label>
              <Input
                id="onb-mobile"
                value={mobile}
                maxLength={20}
                placeholder="+91 98765 43210"
                onChange={(e) => setMobile(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-400">Used for mentor sessions and course updates</p>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
              <Button
                type="button"
                variant="ghost"
                disabled={isBusy}
                loading={busyAction === "skip-step1"}
                onClick={() => void finishOnboarding("skip-step1")}
              >
                {busyAction === "skip-step1" ? "Finishing…" : "Skip Step 2 → Dashboard"}
              </Button>
              <Button
                type="submit"
                disabled={isBusy || usernameCheck.status === "taken"}
                loading={busyAction === "continue"}
              >
                {busyAction === "continue" ? "Saving…" : "Continue to Step 2"}
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <h1 className="font-display text-2xl font-semibold text-ink-900">Education, experience &amp; resume</h1>
          <p className="mt-1 text-sm font-medium text-muted">Step 2 of 2 · Optional background details</p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void finishOnboarding("finish");
            }}
            className="mt-6 space-y-4"
            noValidate
          >
            <div>
              <label htmlFor="onb-education" className="mb-1 block text-sm font-semibold text-ink-700">
                Education level
              </label>
              <Select
                id="onb-education"
                value={educationLevel}
                onChange={(e) => setEducationLevel(e.target.value)}
              >
                <option value="">Prefer not to say</option>
                {EDUCATION.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="onb-institution" className="mb-1 block text-sm font-semibold text-ink-700">
                  Institution
                </label>
                <Input
                  id="onb-institution"
                  value={institution}
                  maxLength={160}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. IIT Delhi"
                />
              </div>
              <div>
                <label htmlFor="onb-field" className="mb-1 block text-sm font-semibold text-ink-700">
                  Field of study
                </label>
                <Input
                  id="onb-field"
                  value={fieldOfStudy}
                  maxLength={160}
                  onChange={(e) => setFieldOfStudy(e.target.value)}
                  placeholder="e.g. Computer Science"
                />
              </div>
            </div>

            <div>
              <label htmlFor="onb-year" className="mb-1 block text-sm font-semibold text-ink-700">
                Graduation year
              </label>
              <Input
                id="onb-year"
                type="number"
                inputMode="numeric"
                min={1950}
                max={2100}
                value={gradYear}
                onChange={(e) => setGradYear(e.target.value)}
                placeholder="e.g. 2025"
              />
            </div>

            <div>
              <label htmlFor="onb-experience" className="mb-1 block text-sm font-semibold text-ink-700">
                Experience &amp; Skills
              </label>
              <textarea
                id="onb-experience"
                value={experience}
                maxLength={3000}
                rows={3}
                onChange={(e) => setExperience(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-[15px] outline-none focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20"
                placeholder="Summary of projects, tools, engineering, creative arts, or teaching experience…"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-semibold text-ink-700">
                Resume / CV (optional)
              </label>
              <ResumeUploader
                resumeName={user.resumeName}
                resumeUpdatedAt={user.resumeUpdatedAt}
              />
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-6">
              <Button type="button" variant="ghost" onClick={() => setStep(0)} disabled={isBusy}>
                Back
              </Button>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={isBusy}
                  loading={busyAction === "skip-step2"}
                  onClick={() => void finishOnboarding("skip-step2")}
                >
                  {busyAction === "skip-step2" ? "Skipping…" : "Skip & go to Dashboard"}
                </Button>
                <Button
                  type="submit"
                  disabled={isBusy}
                  loading={busyAction === "finish"}
                >
                  {busyAction === "finish" ? "Finishing…" : "Finish & Go to Dashboard"}
                </Button>
              </div>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
