"use client";

import { useState } from "react";
import Link from "next/link";
import { Tabs } from "@base-ui/react/tabs";
import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ArrowForward from "@mui/icons-material/ArrowForward";
import Check from "@mui/icons-material/Check";
import { cn } from "@/lib/cn";

const MODES = [
  {
    id: "pick",
    label: "Pick Mentor",
    headline: "Choose your practitioner right from the course page.",
    formatLabel: "Coaching ratio",
    metricValue: 1,
    metricSuffix: ":1",
    points: [
      "Compare active mentors when a cohort has more than one",
      "Switch mentors smoothly as your schedule or project evolves",
    ],
  },
  {
    id: "session",
    label: "Live 1-on-1",
    headline: "Book dedicated doubt sessions with live room countdowns.",
    formatLabel: "Session length",
    metricValue: 45,
    metricSuffix: " min",
    points: [
      "Request 1-on-1 slots straight from your learner dashboard",
      "Join the live call immediately once your mentor shares the link",
    ],
  },
  {
    id: "chat",
    label: "Direct Chat",
    headline: "Private reply threads alongside cohort announcements.",
    formatLabel: "Thread mode",
    metricValue: 1,
    metricSuffix: "-to-1",
    points: [
      "Ask project questions inside persistent mentor chat threads",
      "Receive schedule notices and feedback pinned by course",
    ],
  },
] as const;

export default function HomeMentorshipSection() {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<string>(MODES[0].id);
  const active = MODES.find((m) => m.id === activeId) ?? MODES[0];

  return (
    <section
      id="mentorship"
      aria-labelledby="home-mentorship-heading"
      className="border-t border-ink-800 bg-ink-950 py-16 text-paper sm:py-20"
    >
      <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
        <div className="lg:col-span-5">
          <h2
            id="home-mentorship-heading"
            className="max-w-[16ch] font-display text-3xl font-semibold leading-[1.08] tracking-tight text-white sm:text-4xl"
          >
            Guided 1-on-1 by working practitioners.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-300 sm:text-base">
            Direct code, design, and craft feedback from real mentors — never pre-recorded isolation.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/courses"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800"
            >
              <span>Choose a course</span>
              <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
            </Link>
            <Link
              href="/dashboard/mentor/apply"
              className="inline-flex h-11 items-center justify-center rounded-lg border border-ink-700 px-5 text-sm font-semibold text-paper transition hover:border-ink-500 hover:bg-ink-900"
            >
              Apply to mentor
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <Tabs.Root
            value={activeId}
            onValueChange={setActiveId}
            className="rounded-xl border border-ink-800 bg-ink-900 p-6 sm:p-8"
          >
            <Tabs.List className="flex items-center gap-5 border-b border-ink-800 sm:gap-7">
              {MODES.map(({ id, label }) => {
                const isSelected = id === activeId;
                return (
                  <Tabs.Tab
                    key={id}
                    value={id}
                    className={cn(
                      "relative cursor-pointer whitespace-nowrap pb-3 font-display text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm",
                      isSelected ? "text-white" : "text-ink-400 hover:text-ink-200",
                    )}
                  >
                    {label}
                    {isSelected && (
                      <motion.span
                        layoutId="mentorship-mode-underline"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36 }}
                        className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-brand-400"
                      />
                    )}
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>

            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                transition={{ duration: 0.16 }}
                className="pt-6"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-ink-800 pb-5">
                  <h3 className="max-w-[30ch] font-display text-lg font-semibold text-white sm:text-xl">
                    {active.headline}
                  </h3>
                  <div className="text-right tabular-nums">
                    <span className="block font-mono text-[11px] uppercase text-ink-400">{active.formatLabel}</span>
                    <span className="font-display text-2xl font-semibold text-brand-400">
                      <NumberFlow value={active.metricValue} suffix={active.metricSuffix} />
                    </span>
                  </div>
                </div>

                <ul className="divide-y divide-ink-800 text-sm text-ink-200">
                  {active.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 py-3.5">
                      <Check sx={{ fontSize: 16 }} className="mt-0.5 shrink-0 text-brand-400" aria-hidden />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>
          </Tabs.Root>
        </div>
      </div>
    </section>
  );
}
