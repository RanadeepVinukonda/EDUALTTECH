"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ensureGsapRuntime } from "@/lib/gsapRuntime";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface DualScenario {
  id: string;
  tabLabel: string;
  mentorCourse: string;
  mentorDomain: string;
  mentorMeta: { label: string; value: string }[];
  seekerCourse: string;
  seekerDomain: string;
  seekerMeta: { label: string; value: string }[];
}

const SCENARIOS: DualScenario[] = [
  {
    id: "ai-pottery",
    tabLabel: "AI Engineer · Ceramicist",
    mentorCourse: "Applied AI & Agents",
    mentorDomain: "Technology",
    mentorMeta: [
      { label: "Your seat", value: "Mentor leading 12 seekers" },
      { label: "Thursday, 7:00 PM", value: "Live pull-request & prompt clinic" },
      { label: "Format", value: "Paid cohort mentor" },
    ],
    seekerCourse: "Wheel Pottery & Ceramics",
    seekerDomain: "Alternate Arts",
    seekerMeta: [
      { label: "Your seat", value: "Seeker learning from day zero" },
      { label: "Saturday, 10:00 AM", value: "Centering clay with live studio critique" },
      { label: "Format", value: "1-on-1 practitioner feedback" },
    ],
  },
  {
    id: "guitar-python",
    tabLabel: "Guitarist · Python Builder",
    mentorCourse: "Acoustic Guitar & Harmony",
    mentorDomain: "Music & Vocals",
    mentorMeta: [
      { label: "Your seat", value: "Mentor guiding 9 learners" },
      { label: "Wednesday, 6:30 PM", value: "Chord progressions & ear training" },
      { label: "Format", value: "Paid cohort mentor" },
    ],
    seekerCourse: "AI with Python",
    seekerDomain: "AI & Data",
    seekerMeta: [
      { label: "Your seat", value: "Seeker building first scripts" },
      { label: "Sunday, 11:00 AM", value: "Code walkthrough with systems mentor" },
      { label: "Format", value: "1-on-1 project review" },
    ],
  },
  {
    id: "algo-dance",
    tabLabel: "Systems Mentor · Dancer",
    mentorCourse: "Algorithms & Problem Solving",
    mentorDomain: "Core Engineering",
    mentorMeta: [
      { label: "Your seat", value: "Mentor coaching 15 seekers" },
      { label: "Tuesday, 8:00 PM", value: "Whiteboard decomposition & dry runs" },
      { label: "Format", value: "Paid cohort mentor" },
    ],
    seekerCourse: "Classical & Modern Dance",
    seekerDomain: "Movement & Rhythm",
    seekerMeta: [
      { label: "Your seat", value: "Seeker mastering footwork" },
      { label: "Saturday, 5:00 PM", value: "Live studio stance & phrasing feedback" },
      { label: "Format", value: "Small-group practitioner critique" },
    ],
  },
];

export default function DualRoleSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const leftBodyRef = useRef<HTMLDivElement>(null);
  const rightBodyRef = useRef<HTMLDivElement>(null);
  const tabsWrapRef = useRef<HTMLDivElement>(null);
  const underlineRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const hasInteractedRef = useRef(false);

  const [activeIdx, setActiveIdx] = useState(0);
  const scenario = SCENARIOS[activeIdx];

  const moveUnderline = useCallback((idx: number, immediate = false) => {
    const wrap = tabsWrapRef.current;
    const bar = underlineRef.current;
    const btn = tabRefs.current[idx];
    if (!wrap || !bar || !btn) return;

    const wrapRect = wrap.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const x = btnRect.left - wrapRect.left;

    if (immediate) {
      gsap.set(bar, { x, width: btnRect.width });
    } else {
      gsap.to(bar, { x, width: btnRect.width, duration: 0.32, ease: "power3.out", overwrite: "auto" });
    }
  }, []);

  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    const frame = frameRef.current;
    if (!section || !heading || !frame) return;

    ensureGsapRuntime();
    moveUnderline(0, true);

    const ctx = gsap.context(() => {
      const split = SplitText.create(heading, {
        type: "words",
        mask: "words",
        autoSplit: true,
        onSplit(self) {
          return gsap.from(self.words, {
            yPercent: 110,
            autoAlpha: 0,
            duration: 0.72,
            stagger: 0.045,
            ease: "expo.out",
            onComplete: () => self.revert(),
            scrollTrigger: {
              trigger: heading,
              start: "top 86%",
              once: true,
            },
          });
        },
      });

      gsap.fromTo(
        frame,
        { y: 24, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 0.65,
          ease: "expo.out",
          clearProps: "transform,opacity,visibility",
          scrollTrigger: {
            trigger: frame,
            start: "top 84%",
            once: true,
          },
        },
      );

      return () => {
        split.revert();
      };
    }, sectionRef);

    const onResize = () => moveUnderline(activeIdx, true);
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      ctx.revert();
    };
  }, [moveUnderline]);

  useIsomorphicLayoutEffect(() => {
    moveUnderline(activeIdx, false);
    if (!hasInteractedRef.current) return;

    const leftBody = leftBodyRef.current;
    const rightBody = rightBodyRef.current;
    if (!leftBody || !rightBody) return;

    ensureGsapRuntime();
    gsap.fromTo(
      [leftBody, rightBody],
      { y: 12, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.36, stagger: 0.05, ease: "power3.out", clearProps: "transform,opacity" },
    );
  }, [activeIdx, moveUnderline]);

  const handleSelectScenario = (idx: number) => {
    if (idx === activeIdx) return;
    hasInteractedRef.current = true;
    setActiveIdx(idx);
  };

  return (
    <section
      ref={sectionRef}
      id="dual-role"
      aria-labelledby="dual-role-heading"
      className="border-b border-ink-800 bg-ink-950 py-20 text-paper sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Clean Editorial Split Header */}
        <div className="flex flex-col gap-6 border-b border-ink-800 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              ref={headingRef}
              id="dual-role-heading"
              style={{ textWrap: "wrap" }}
              className="max-w-[18ch] font-display text-section font-semibold leading-[1.04] tracking-tight text-paper"
            >
              Teach one craft. Learn the next.
            </h2>
            <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-ink-200 sm:text-base">
              Your EduAltTech account never locks you to a single role. Lead paid sessions in what you already build while sitting as a beginner seeker in a completely different studio—active side by side every week.
            </p>
          </div>

          {/* Sample Dual-Week Scenario Tabs */}
          <div
            ref={tabsWrapRef}
            role="tablist"
            aria-label="Example dual-role profiles"
            className="relative flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-ink-800"
          >
            {SCENARIOS.map((item, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectScenario(idx)}
                  className={`pb-3 text-xs font-semibold transition-colors sm:text-sm ${
                    active ? "text-paper" : "text-ink-400 hover:text-ink-200"
                  }`}
                >
                  {item.tabLabel}
                </button>
              );
            })}
            <span
              ref={underlineRef}
              aria-hidden="true"
              className="pointer-events-none absolute bottom-[-1px] left-0 h-[2px] bg-brand-400"
            />
          </div>
        </div>

        {/* High-Contrast Architectural Split Stage — Mentor Seat vs Seeker Seat Simultaneously */}
        <div
          ref={frameRef}
          className="mt-10 grid overflow-hidden rounded-lg border border-ink-800 lg:grid-cols-2"
        >
          {/* LEFT PANEL: SAME PERSON TEACHING */}
          <div className="flex flex-col justify-between bg-ink-900 p-7 sm:p-10">
            <div ref={leftBodyRef}>
              <div className="flex items-center justify-between gap-4 border-b border-ink-800 pb-4">
                <span className="font-mono text-xs font-semibold text-brand-400">
                  COURSE 01 · TEACHING AS MENTOR
                </span>
                <span className="text-xs text-ink-300">{scenario.mentorDomain}</span>
              </div>

              <h3 className="mt-6 font-display text-2xl font-semibold leading-tight text-paper sm:text-3xl">
                {scenario.mentorCourse}
              </h3>

              <dl className="mt-6 divide-y divide-ink-800 border-t border-ink-800 text-sm">
                {scenario.mentorMeta.map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-xs text-ink-400">{row.label}</dt>
                    <dd className="text-right font-medium text-paper">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-ink-800 pt-5 text-sm">
              <span className="text-xs text-ink-300">Same profile · Instructor view</span>
              <Link
                href="/mentor"
                className="font-semibold text-brand-400 transition-colors hover:text-brand-300"
              >
                Apply to mentor &rarr;
              </Link>
            </div>
          </div>

          {/* RIGHT PANEL: SAME PERSON LEARNING */}
          <div className="flex flex-col justify-between bg-paper p-7 text-ink sm:p-10">
            <div ref={rightBodyRef}>
              <div className="flex items-center justify-between gap-4 border-b border-rule pb-4">
                <span className="font-mono text-xs font-semibold text-brand-700">
                  COURSE 02 · LEARNING AS SEEKER
                </span>
                <span className="text-xs text-ink-2">{scenario.seekerDomain}</span>
              </div>

              <h3 className="mt-6 font-display text-2xl font-semibold leading-tight text-ink-900 sm:text-3xl">
                {scenario.seekerCourse}
              </h3>

              <dl className="mt-6 divide-y divide-rule border-t border-rule text-sm">
                {scenario.seekerMeta.map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-4 py-3.5">
                    <dt className="text-xs text-muted">{row.label}</dt>
                    <dd className="text-right font-medium text-ink-900">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-rule pt-5 text-sm">
              <span className="text-xs text-ink-2">Same profile · Beginner seat</span>
              <Link
                href="/courses"
                className="font-semibold text-brand-700 transition-colors hover:text-brand-800"
              >
                Browse courses &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
