"use client";

import { useState } from "react";
import Link from "next/link";
import { Tabs } from "@base-ui/react/tabs";
import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { cn } from "@/lib/cn";

interface DualScenario {
  id: string;
  tabLabel: string;
  mentorCourse: string;
  mentorDomain: string;
  mentorSchedule: string;
  mentorLearners: number;
  seekerCourse: string;
  seekerDomain: string;
  seekerSchedule: string;
  seekerDurationMins: number;
}

const SCENARIOS: DualScenario[] = [
  {
    id: "ai-pottery",
    tabLabel: "AI + Pottery",
    mentorCourse: "Applied AI & Agents",
    mentorDomain: "Technology",
    mentorSchedule: "Thu · 7:00 PM",
    mentorLearners: 12,
    seekerCourse: "Wheel Pottery & Ceramics",
    seekerDomain: "Alt Arts",
    seekerSchedule: "Sat · 10:00 AM",
    seekerDurationMins: 90,
  },
  {
    id: "guitar-python",
    tabLabel: "Guitar + Python",
    mentorCourse: "Acoustic Guitar & Harmony",
    mentorDomain: "Music & Vocals",
    mentorSchedule: "Wed · 6:30 PM",
    mentorLearners: 9,
    seekerCourse: "AI with Python",
    seekerDomain: "AI & Data",
    seekerSchedule: "Sun · 11:00 AM",
    seekerDurationMins: 75,
  },
  {
    id: "algo-dance",
    tabLabel: "Systems + Dance",
    mentorCourse: "Algorithms & Systems",
    mentorDomain: "Core Engineering",
    mentorSchedule: "Tue · 8:00 PM",
    mentorLearners: 15,
    seekerCourse: "Classical & Modern Dance",
    seekerDomain: "Movement",
    seekerSchedule: "Sat · 5:00 PM",
    seekerDurationMins: 60,
  },
];

export default function DualRoleSection() {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<string>(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((s) => s.id === activeId) ?? SCENARIOS[0];

  return (
    <section
      id="dual-role"
      aria-labelledby="dual-role-heading"
      className="border-b border-ink-800 bg-ink-950 py-16 text-paper sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 border-b border-ink-800 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              id="dual-role-heading"
              className="font-display text-3xl font-semibold leading-[1.06] tracking-tight text-paper sm:text-4xl"
            >
              Teach one craft. Learn another.
            </h2>
            <p className="mt-2.5 text-sm text-ink-300 sm:text-base">
              One login lets you mentor a paid cohort while learning in another studio every week.
            </p>
          </div>

          <Tabs.Root value={activeId} onValueChange={setActiveId}>
            <Tabs.List className="flex items-center gap-5 border-b border-ink-800 sm:gap-6">
              {SCENARIOS.map((item) => {
                const active = item.id === activeId;
                return (
                  <Tabs.Tab
                    key={item.id}
                    value={item.id}
                    className={cn(
                      "relative cursor-pointer whitespace-nowrap pb-3 font-display text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm",
                      active ? "text-paper" : "text-ink-400 hover:text-ink-200",
                    )}
                  >
                    {item.tabLabel}
                    {active && (
                      <motion.span
                        layoutId="dual-role-underline"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 440, damping: 36 }}
                        className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-brand-400"
                      />
                    )}
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>
          </Tabs.Root>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={scenario.id}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="mt-8 grid overflow-hidden rounded-xl border border-ink-800 lg:grid-cols-2"
          >
            {/* MENTOR HALF */}
            <div className="flex flex-col justify-between bg-ink-900 p-6 sm:p-9">
              <div>
                <div className="flex items-center justify-between gap-3 border-b border-ink-800 pb-4 text-xs">
                  <span className="font-mono font-semibold uppercase tracking-wider text-brand-400">
                    Teaching as Mentor
                  </span>
                  <span className="text-ink-300">{scenario.mentorDomain}</span>
                </div>

                <h3 className="mt-6 font-display text-2xl font-semibold text-paper sm:text-3xl">
                  {scenario.mentorCourse}
                </h3>

                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-300 tabular-nums">
                  <span>
                    Cohort of <strong className="font-semibold text-paper"><NumberFlow value={scenario.mentorLearners} /></strong> seekers
                  </span>
                  <span className="text-ink-600" aria-hidden>·</span>
                  <span className="text-brand-300">{scenario.mentorSchedule}</span>
                </div>
              </div>

              <div className="mt-8 flex items-center justify-between border-t border-ink-800 pt-5 text-sm">
                <span className="text-xs text-ink-400">Instructor workspace</span>
                <Link
                  href="/mentor"
                  className="inline-flex items-center gap-1 font-semibold text-brand-400 transition-colors hover:text-brand-300"
                >
                  <span>Apply to mentor</span>
                  <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
                </Link>
              </div>
            </div>

            {/* SEEKER HALF */}
            <div className="flex flex-col justify-between bg-paper p-6 text-ink sm:p-9">
              <div>
                <div className="flex items-center justify-between gap-3 border-b border-rule pb-4 text-xs">
                  <span className="font-mono font-semibold uppercase tracking-wider text-brand-700">
                    Learning as Seeker
                  </span>
                  <span className="text-ink-2">{scenario.seekerDomain}</span>
                </div>

                <h3 className="mt-6 font-display text-2xl font-semibold text-ink-900 sm:text-3xl">
                  {scenario.seekerCourse}
                </h3>

                <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-ink-2 tabular-nums">
                  <span>
                    <strong className="font-semibold text-ink-900"><NumberFlow value={scenario.seekerDurationMins} /> min</strong> live critique
                  </span>
                  <span className="text-rule" aria-hidden>·</span>
                  <span className="font-medium text-brand-700">{scenario.seekerSchedule}</span>
                </div>
              </div>

              <div className="mt-8 flex items-center justify-between border-t border-rule pt-5 text-sm">
                <span className="text-xs text-muted">Same profile · Learner seat</span>
                <Link
                  href="/courses"
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 transition-colors hover:text-brand-800"
                >
                  <span>Browse courses</span>
                  <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
                </Link>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </section>
  );
}
