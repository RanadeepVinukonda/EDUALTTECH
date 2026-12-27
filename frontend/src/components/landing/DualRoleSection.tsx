"use client";

import { useState } from "react";
import Link from "next/link";
import { Tabs } from "@base-ui/react/tabs";
import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import ArrowForward from "@mui/icons-material/ArrowForward";
import SchoolOutlined from "@mui/icons-material/SchoolOutlined";
import AutoStoriesOutlined from "@mui/icons-material/AutoStoriesOutlined";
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
    tabLabel: "AI · Pottery",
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
    tabLabel: "Guitar · Python",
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
    tabLabel: "DSA · Dance",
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
        <div className="flex flex-col gap-5 border-b border-ink-800 pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-300">
              Dual-Role Account
            </p>
            <h2
              id="dual-role-heading"
              className="mt-2 font-display text-3xl font-semibold tracking-tight text-paper sm:text-4xl"
            >
              Teach one craft. Learn another.
            </h2>
          </div>

          <Tabs.Root value={activeId} onValueChange={setActiveId}>
            <Tabs.List className="relative grid grid-cols-3 gap-1 rounded-xl border border-ink-800 bg-ink-900 p-1 sm:inline-flex">
              {SCENARIOS.map((item) => {
                const active = item.id === activeId;
                return (
                  <Tabs.Tab
                    key={item.id}
                    value={item.id}
                    className={cn(
                      "relative z-10 cursor-pointer rounded-lg px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm",
                      active ? "text-ink-950" : "text-ink-300 hover:text-paper",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="dual-role-pill"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-lg bg-brand-400 shadow-xs"
                      />
                    )}
                    <span className="whitespace-nowrap">{item.tabLabel}</span>
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>
          </Tabs.Root>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={scenario.id}
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
            className="mt-8 grid overflow-hidden rounded-2xl border border-ink-800 lg:grid-cols-2"
          >
            {/* LEFT PANEL: MENTOR */}
            <div className="flex flex-col justify-between bg-ink-900 p-6 sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-400/30 bg-brand-500/15 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-brand-300">
                    <SchoolOutlined sx={{ fontSize: 14 }} aria-hidden />
                    Mentor Seat
                  </span>
                  <span className="font-mono text-xs text-ink-300">{scenario.mentorDomain}</span>
                </div>

                <h3 className="mt-5 font-display text-2xl font-semibold text-paper sm:text-3xl">
                  {scenario.mentorCourse}
                </h3>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-ink-800 bg-ink-950/60 p-4">
                  <div>
                    <p className="font-mono text-[11px] uppercase text-ink-400">Live Cohort</p>
                    <p className="mt-1 font-display text-lg font-semibold text-paper tabular-nums">
                      <NumberFlow value={scenario.mentorLearners} suffix=" seekers" />
                    </p>
                  </div>
                  <div className="border-l border-ink-800 pl-3">
                    <p className="font-mono text-[11px] uppercase text-ink-400">Next Class</p>
                    <p className="mt-1 font-display text-base font-semibold text-brand-300">
                      {scenario.mentorSchedule}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-ink-800 pt-4 text-sm">
                <span className="text-xs text-ink-400">Paid practitioner track</span>
                <Link
                  href="/mentor"
                  className="inline-flex items-center gap-1 font-semibold text-brand-400 transition-colors hover:text-brand-300"
                >
                  <span>Apply to mentor</span>
                  <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
                </Link>
              </div>
            </div>

            {/* RIGHT PANEL: SEEKER */}
            <div className="flex flex-col justify-between bg-paper p-6 text-ink sm:p-8">
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rule bg-paper-2 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-brand-700">
                    <AutoStoriesOutlined sx={{ fontSize: 14 }} aria-hidden />
                    Seeker Seat
                  </span>
                  <span className="font-mono text-xs text-ink-2">{scenario.seekerDomain}</span>
                </div>

                <h3 className="mt-5 font-display text-2xl font-semibold text-ink-900 sm:text-3xl">
                  {scenario.seekerCourse}
                </h3>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-rule bg-[#ffffff] p-4 shadow-2xs">
                  <div>
                    <p className="font-mono text-[11px] uppercase text-muted">Studio Session</p>
                    <p className="mt-1 font-display text-lg font-semibold text-ink-900 tabular-nums">
                      <NumberFlow value={scenario.seekerDurationMins} suffix=" min" />
                    </p>
                  </div>
                  <div className="border-l border-rule pl-3">
                    <p className="font-mono text-[11px] uppercase text-muted">Next Class</p>
                    <p className="mt-1 font-display text-base font-semibold text-brand-700">
                      {scenario.seekerSchedule}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-rule pt-4 text-sm">
                <span className="text-xs text-ink-2">Same login · Guided seat</span>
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
