"use client";

import { useState } from "react";
import { Tabs } from "@base-ui/react/tabs";
import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import ArrowForward from "@mui/icons-material/ArrowForward";
import CheckCircle from "@mui/icons-material/CheckCircle";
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
    tags: ["Weekly builds", "Practitioner mentor"],
  },
  {
    id: "robotics-stem",
    label: "Robotics",
    grades: 4,
    gradeEnd: 10,
    hoursPerWeek: 2,
    batchCap: 25,
    tags: ["Hardware kits", "Demo day"],
  },
  {
    id: "alt-arts",
    label: "Alt Arts",
    grades: 3,
    gradeEnd: 12,
    hoursPerWeek: 3,
    batchCap: 20,
    tags: ["Music & Pottery", "On-campus studio"],
  },
] as const;

/**
 * Home section 4: Compact visual school curriculum selector + instant Admin inquiry form.
 */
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
      className="border-y border-rule bg-paper-2 py-14 sm:py-16"
    >
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-mono font-semibold uppercase tracking-[0.12em] text-brand-700">
            <SchoolOutlined sx={{ fontSize: 15 }} aria-hidden />
            <span>For Schools</span>
          </div>
          <h2
            id="school-curriculum-heading"
            className="mt-3 max-w-[16ch] font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
          >
            Built into your school timetable.
          </h2>

          <Tabs.Root value={selectedProgram} onValueChange={setSelectedProgram} className="mt-6">
            <Tabs.List className="relative grid grid-cols-3 gap-1 rounded-xl border border-rule bg-paper p-1">
              {PROGRAMS.map((prog) => {
                const isActive = prog.id === selectedProgram;
                return (
                  <Tabs.Tab
                    key={prog.id}
                    value={prog.id}
                    className={cn(
                      "relative z-10 cursor-pointer rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 sm:text-sm",
                      isActive ? "text-white" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="school-program-pill"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-lg bg-brand-600 shadow-xs"
                      />
                    )}
                    <span className="truncate">{prog.label}</span>
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>

            <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-2xl border border-rule bg-[#ffffff] p-4 shadow-elev1">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wide text-muted">Grades</p>
                <p className="mt-1 font-display text-xl font-semibold text-ink tabular-nums">
                  <NumberFlow value={active.grades} />–<NumberFlow value={active.gradeEnd} />
                </p>
              </div>
              <div className="border-x border-rule px-3">
                <p className="font-mono text-[11px] uppercase tracking-wide text-muted">Weekly</p>
                <p className="mt-1 font-display text-xl font-semibold text-ink tabular-nums">
                  <NumberFlow value={active.hoursPerWeek} suffix=" hrs" />
                </p>
              </div>
              <div className="pl-1">
                <p className="font-mono text-[11px] uppercase tracking-wide text-muted">Batch cap</p>
                <p className="mt-1 font-display text-xl font-semibold text-brand-700 tabular-nums">
                  <NumberFlow value={active.batchCap} />
                </p>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="mt-3 flex flex-wrap gap-2"
              >
                {active.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-[#ffffff] px-3 py-1 text-xs font-medium text-ink-2"
                  >
                    <CheckCircle sx={{ fontSize: 14 }} className="text-brand-600" aria-hidden />
                    {tag}
                  </span>
                ))}
              </motion.div>
            </AnimatePresence>
          </Tabs.Root>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-3xl border border-rule bg-[#ffffff] p-5 shadow-elev1 sm:p-7">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-ink sm:text-xl">School inquiry</h3>
              <span className="rounded-full bg-paper-2 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink-2">
                {active.label}
              </span>
            </div>

            {sent ? (
              <div
                role="status"
                className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-950"
              >
                <p className="font-semibold">Inquiry received.</p>
                <p className="mt-1 text-emerald-900">Our academic team will reach out by email shortly.</p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-3 cursor-pointer text-xs font-semibold text-brand-800 underline underline-offset-4 hover:text-brand-900"
                >
                  Send another
                </button>
              </div>
            ) : (
              <form onSubmit={(e) => void submit(e)} className="mt-4 space-y-3.5">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="school-name-input" className="block text-xs font-semibold text-ink-2">
                      School Name
                    </label>
                    <input
                      id="school-name-input"
                      type="text"
                      required
                      value={schoolName}
                      onChange={(e) => setSchoolName(e.target.value)}
                      placeholder="Sharada Vidhyalaya"
                      className="mt-1 h-10.5 w-full rounded-xl border border-rule bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                  <div>
                    <label htmlFor="school-email-input" className="block text-xs font-semibold text-ink-2">
                      Official Email
                    </label>
                    <input
                      id="school-email-input"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="principal@school.edu"
                      className="mt-1 h-10.5 w-full rounded-xl border border-rule bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="school-details-input" className="block text-xs font-semibold text-ink-2">
                    Grades &amp; Needs
                  </label>
                  <input
                    id="school-details-input"
                    type="text"
                    required
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="e.g. Grades 6–9 · AI + Robotics · 2 sections"
                    className="mt-1 h-10.5 w-full rounded-xl border border-rule bg-paper px-3.5 text-sm text-ink placeholder:text-muted focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-red-600">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 disabled:opacity-60"
                >
                  {busy && (
                    <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  )}
                  <span>{busy ? "Sending…" : "Send curriculum request"}</span>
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
