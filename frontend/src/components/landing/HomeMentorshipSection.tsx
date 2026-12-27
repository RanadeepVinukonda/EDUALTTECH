"use client";

import { useState } from "react";
import Link from "next/link";
import { Tabs } from "@base-ui/react/tabs";
import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import SupervisorAccountOutlined from "@mui/icons-material/SupervisorAccountOutlined";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import ChatOutlined from "@mui/icons-material/ChatOutlined";
import ArrowForward from "@mui/icons-material/ArrowForward";
import CheckCircle from "@mui/icons-material/CheckCircle";
import { cn } from "@/lib/cn";

const MODES = [
  {
    id: "pick",
    label: "Pick Mentor",
    Icon: SupervisorAccountOutlined,
    headline: "Compare active mentors per course",
    badge: "Course Page",
    metricLabel: "Ratio",
    metricValue: 1,
    metricSuffix: ":1",
    chips: ["Verified portfolio", "Transparent schedule", "Switch anytime"],
  },
  {
    id: "session",
    label: "Live 1-on-1",
    Icon: EventAvailableOutlined,
    headline: "Book slots & join via dashboard countdown",
    badge: "Room Link Ready",
    metricLabel: "Session",
    metricValue: 45,
    metricSuffix: " min",
    chips: ["Live screen share", "Instant calendar sync", "Code & craft review"],
  },
  {
    id: "chat",
    label: "Direct Chat",
    Icon: ChatOutlined,
    headline: "Private threads + cohort announcements",
    badge: "Unread Replies",
    metricLabel: "Mentors",
    metricValue: 24,
    metricSuffix: "/7 Q&A",
    chips: ["Thread replies", "Pinned updates", "Feedback history"],
  },
] as const;

/**
 * Home section 8: Interactive 1-on-1 Mentorship preview card before Footer.
 */
export default function HomeMentorshipSection() {
  const reduceMotion = useReducedMotion();
  const [activeId, setActiveId] = useState<string>(MODES[0].id);
  const active = MODES.find((m) => m.id === activeId) ?? MODES[0];

  return (
    <section
      id="mentorship"
      aria-labelledby="home-mentorship-heading"
      className="border-t border-rule bg-ink-950 py-14 text-paper sm:py-16"
    >
      <div className="mx-auto grid max-w-6xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8">
        <div className="lg:col-span-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-300">
            1-on-1 Mentorship
          </p>
          <h2
            id="home-mentorship-heading"
            className="mt-2.5 max-w-[16ch] font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"
          >
            Guided 1-on-1 by practitioners.
          </h2>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/courses"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800"
            >
              <span>Pick a course</span>
              <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
            </Link>
            <Link
              href="/dashboard/mentor/apply"
              className="inline-flex h-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Apply to mentor
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <Tabs.Root value={activeId} onValueChange={setActiveId}>
            <Tabs.List className="relative grid grid-cols-3 gap-1 rounded-xl border border-ink-800 bg-ink-900 p-1">
              {MODES.map(({ id, label, Icon }) => {
                const isSelected = id === activeId;
                return (
                  <Tabs.Tab
                    key={id}
                    value={id}
                    className={cn(
                      "relative z-10 inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 sm:text-sm",
                      isSelected ? "text-white" : "text-ink-300 hover:text-white",
                    )}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="mentorship-mode-pill"
                        transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 34 }}
                        className="absolute inset-0 -z-10 rounded-lg bg-brand-600 shadow-xs"
                      />
                    )}
                    <Icon sx={{ fontSize: 16 }} className="hidden shrink-0 sm:inline-block" aria-hidden />
                    <span className="truncate">{label}</span>
                  </Tabs.Tab>
                );
              })}
            </Tabs.List>

            <AnimatePresence mode="wait">
              <motion.div
                key={active.id}
                initial={reduceMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="mt-4 rounded-2xl border border-ink-800 bg-ink-900/95 p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-800 pb-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-300">
                      {active.badge}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-semibold text-white sm:text-xl">
                      {active.headline}
                    </h3>
                  </div>

                  <div className="rounded-xl border border-ink-700 bg-ink-950 px-3.5 py-2 text-right">
                    <p className="font-mono text-[10px] uppercase text-ink-400">{active.metricLabel}</p>
                    <p className="font-display text-lg font-semibold text-brand-300 tabular-nums">
                      <NumberFlow value={active.metricValue} suffix={active.metricSuffix} />
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {active.chips.map((chip) => (
                    <span
                      key={chip}
                      className="inline-flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-950/70 px-3 py-1.5 text-xs font-medium text-ink-200"
                    >
                      <CheckCircle sx={{ fontSize: 14 }} className="text-brand-400" aria-hidden />
                      {chip}
                    </span>
                  ))}
                </div>
              </motion.div>
            </AnimatePresence>
          </Tabs.Root>
        </div>
      </div>
    </section>
  );
}
