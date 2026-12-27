"use client";

import { useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { api, ApiError } from "@/lib/api";
import { notifyError, notifyLoading, notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/cn";

const PROGRAMS = [
  {
    id: "ai-coding",
    label: "AI & Coding",
    grades: 6,
    gradeEnd: 12,
    hoursPerWeek: 2,
    batchCap: 30,
    outcome: "Student-built AI & software demos",
  },
  {
    id: "robotics-stem",
    label: "Robotics",
    grades: 4,
    gradeEnd: 10,
    hoursPerWeek: 2,
    batchCap: 25,
    outcome: "Working hardware & sensor prototypes",
  },
  {
    id: "alt-arts",
    label: "Alt Arts",
    grades: 3,
    gradeEnd: 12,
    hoursPerWeek: 3,
    batchCap: 20,
    outcome: "Guided studio craft & live showcase",
  },
] as const;

export default function SchoolCurriculumSection() {
  const reduceMotion = useReducedMotion();
  const [selectedProgram, setSelectedProgram] = useState<string>(PROGRAMS[0].id);
  const [schoolName, setSchoolName] = useState("");
  const [email, setEmail] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = PROGRAMS.find((p) => p.id === selectedProgram) ?? PROGRAMS[0];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);

    if (schoolName.trim().length < 2) {
      setError("Enter your school name.");
      return;
    }
    if (!email.trim().includes("@")) {
      setError("Enter a valid official email.");
      return;
    }
    if (details.trim().length < 4) {
      setError("Add grades or curriculum track.");
      return;
    }

    setBusy(true);
    const toastId = notifyLoading("Sending curriculum request…");
    try {
      await api("/contact", {
        method: "POST",
        body: {
          name: schoolName.trim(),
          email: email.trim(),
          subject: `School Curriculum Request — ${schoolName.trim()} (${active.label})`,
          body: details.trim(),
        },
      });
      notifySuccess("Curriculum request sent to admin team", toastId);
      setSent(true);
      setSchoolName("");
      setEmail("");
      setDetails("");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not send request. Please try again.";
      notifyError(msg, toastId);
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="school-curriculum"
      aria-labelledby="school-curriculum-heading"
      className="border-y border-rule bg-paper-2 py-16 sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:px-8">
        <div className="lg:col-span-6">
          <h2
            id="school-curriculum-heading"
            className="max-w-[16ch] font-display text-3xl font-semibold leading-[1.08] tracking-tight text-ink sm:text-4xl"
          >
            Built into your school timetable.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-2 sm:text-base">
            Practitioner-led programs tailored for campus schedules, online or in person.
          </p>

          <Tabs.Root value={selectedProgram} onValueChange={setSelectedProgram} className="mt-7">
            <Tabs.List className="flex items-center gap-6 border-b border-rule">
              {PROGRAMS.map((prog) => {
                const isActive = prog.id === selectedProgram;
                return (
                  <Tabs.Tab
                    key={prog.id}
                    value={prog.id}
                    className={cn(
                      "relative cursor-pointer pb-3 font-display text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600",
                      isActive ? "text-ink" : "text-muted hover:text-ink",
                    )}
                  >
                    {prog.label}
                    {isActive && (
                      <motion.span
                        layoutId="school-program-underline"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36 }}
                        className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-brand-600"
                      />
                    )}
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>

            <AnimatePresence mode="wait">
              <motion.dl
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="divide-y divide-rule border-b border-rule text-sm"
              >
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="text-ink-2">Grades &amp; batch</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    Grades <NumberFlow value={active.grades} />–<NumberFlow value={active.gradeEnd} /> · Max <NumberFlow value={active.batchCap} />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="text-ink-2">Weekly cadence</dt>
                  <dd className="font-semibold text-ink tabular-nums">
                    <NumberFlow value={active.hoursPerWeek} suffix=" hrs / week" />
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4 py-3.5">
                  <dt className="text-ink-2">Outcome</dt>
                  <dd className="text-right font-semibold text-brand-700">{active.outcome}</dd>
                </div>
              </motion.dl>
            </AnimatePresence>
          </Tabs.Root>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-xl border border-rule bg-paper p-6 sm:p-8">
            <div className="flex items-baseline justify-between gap-3 border-b border-rule pb-4">
              <h3 className="font-display text-lg font-semibold text-ink sm:text-xl">
                Request a school curriculum
              </h3>
              <span className="font-mono text-xs font-semibold text-brand-700">{active.label}</span>
            </div>

            {sent ? (
              <div
                role="status"
                className="mt-5 rounded-lg border border-brand-200 bg-brand-50 p-5 text-sm text-ink"
              >
                <p className="font-semibold text-brand-800">Inquiry received.</p>
                <p className="mt-1 text-ink-2">Our academic team will reach out by email shortly.</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-3 cursor-pointer text-xs font-semibold text-brand-700 underline underline-offset-4 hover:text-brand-800"
                >
                  Send another request
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void submit(e)} className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school-name-input" className="block text-xs font-semibold text-ink-2">
                      School name
                    </label>
                    <input
                      id="school-name-input"
                      type="text"
                      required
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="Sharada Vidhyalaya"
                      className="mt-1.5 h-11 w-full rounded-lg border border-rule bg-[#ffffff] px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="school-email-input" className="block text-xs font-semibold text-ink-2">
                      Official email
                    </label>
                    <input
                      id="school-email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="principal@school.edu"
                      className="mt-1.5 h-11 w-full rounded-lg border border-rule bg-[#ffffff] px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="school-details-input" className="block text-xs font-semibold text-ink-2">
                    Grades &amp; curriculum needs
                  </label>
                  <input
                    id="school-details-input"
                    type="text"
                    required
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="e.g. Grades 6–9 · AI + Robotics · 2 sections"
                    className="mt-1.5 h-11 w-full rounded-lg border border-rule bg-[#ffffff] px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-danger">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-60"
                >
                  {busy && (
                    <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  )}
                  <span>{busy ? "Sending request…" : "Send curriculum request"}</span>
                  {!busy && <ArrowForward sx={{ fontSize: 16 }} aria-hidden />}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
