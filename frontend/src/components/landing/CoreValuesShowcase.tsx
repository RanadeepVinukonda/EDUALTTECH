"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const MENTOR_STEPS = [
  {
    num: "01",
    title: "Seeker brings real work",
    body: "You arrive with an unsolved bug, half-written piece, or rough sketch instead of waiting through pre-recorded theory.",
  },
  {
    num: "02",
    title: "Paired 1-on-1 with a practitioner",
    body: "A working engineer, artist, or coach reviews what you made line by line and teaches the exact next habit.",
  },
  {
    num: "03",
    title: "Verified revision loop",
    body: "Every session ends with concrete changes to build and re-test before your next critique.",
  },
] as const;

const EDU_TRACK_CARDS = [
  { id: "code", title: "Software & Systems", tone: "#38BDF8", tag: "Engineering" },
  { id: "ai", title: "Applied AI Agents", tone: "#22D3EE", tag: "Intelligence" },
  { id: "math", title: "Discrete & Applied Math", tone: "#FBBF24", tag: "Foundations" },
  { id: "physics", title: "Engineering Physics", tone: "#10B981", tag: "Simulation" },
  { id: "cloud", title: "Distributed Cloud", tone: "#A78BFA", tag: "Infrastructure" },
] as const;

const ALT_TRACK_CARDS = [
  { id: "swim", title: "Swimming & Aquatics", tone: "#38BDF8", tag: "Endurance" },
  { id: "music", title: "Music & Acoustic Craft", tone: "#FBBF24", tag: "Rhythm" },
  { id: "dance", title: "Movement & Dance", tone: "#FB7185", tag: "Expression" },
  { id: "archery", title: "Precision Archery", tone: "#EF4444", tag: "Focus" },
  { id: "paint", title: "Painting & Visual Form", tone: "#2DD4BF", tag: "Studio" },
] as const;

const OPEN_NOTES = [
  {
    num: "01",
    title: "First Principles in AI",
    note: "From linear intuition to tool-calling agents — zero fluff, full diagrams.",
    accent: "#10B981",
    slug: "/resources",
  },
  {
    num: "02",
    title: "Algorithmic Thinking Notes",
    note: "Data structures, state machines, and debugging checklists written clearly.",
    accent: "#38BDF8",
    slug: "/resources",
  },
  {
    num: "03",
    title: "Acoustics, Rhythm & Ear Training",
    note: "Tempo exercises, chord shapes, and vocal warmups open to every visitor.",
    accent: "#FBBF24",
    slug: "/resources",
  },
  {
    num: "04",
    title: "Perspective, Light & Ceramic Form",
    note: "Studio composition sheets and pottery wheel fundamentals free for life.",
    accent: "#FB7185",
    slug: "/resources",
  },
] as const;

function TrackCardIcon({ id, tone }: { id: string; tone: string }) {
  switch (id) {
    case "code":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <rect x="3" y="6" width="30" height="24" rx="5" fill="#132238" stroke={tone} strokeWidth="1.6" />
          <path d="M13,14 L8,18 L13,22 M23,14 L28,18 L23,22 M19.5,12 L16.5,24" stroke={tone} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "ai":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <path d="M18,7 V11" stroke="#94A3B8" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="18" cy="5.5" r="2.2" fill="#10B981" />
          <rect x="7" y="11" width="22" height="19" rx="5.5" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="10.5" y="14.5" width="15" height="7" rx="2.5" fill="#0B1424" stroke={tone} strokeWidth="1.2" />
          <circle cx="14.5" cy="18" r="1.8" fill={tone} />
          <circle cx="21.5" cy="18" r="1.8" fill={tone} />
          <path d="M13,25.5 H23" stroke="#818CF8" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case "math":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <path d="M20,9 H8 L15,18 L8,27 H20" stroke={tone} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M21,25 Q26,12 31,17" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
          <circle cx="31" cy="17" r="2" fill="#10B981" />
        </svg>
      );
    case "physics":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <ellipse cx="18" cy="18" rx="14" ry="5.5" transform="rotate(35 18 18)" stroke="#38BDF8" strokeWidth="1.6" />
          <ellipse cx="18" cy="18" rx="14" ry="5.5" transform="rotate(-35 18 18)" stroke="#A78BFA" strokeWidth="1.6" />
          <circle cx="18" cy="18" r="2.8" fill="#FBBF24" />
        </svg>
      );
    case "cloud":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <path d="M10,27 H26 C29.5,27 32,24.5 32,21.5 C32,18.5 29.8,16 26.8,16 C25.8,11.8 21.8,9.5 17.5,10.2 C13.8,10.8 11.4,13.5 11,16.8 C7.6,17 5,19.4 5,22.4 C5,25 7.2,27 10,27 Z" fill="#132238" stroke={tone} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case "swim":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <circle cx="24" cy="13" r="3.2" fill="#FBBF24" />
          <path d="M8,18 C13,14 19,14 23,17" stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M6,24 Q12,20 18,24 T30,24" stroke={tone} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "music":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <path d="M13,25 V10 L27,7 V22" stroke={tone} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="10.5" cy="25" r="3.2" fill={tone} />
          <circle cx="24.5" cy="22" r="3.2" fill="#FB7185" />
        </svg>
      );
    case "dance":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <circle cx="18" cy="8.5" r="2.8" fill="#FDE68A" />
          <path d="M10,12 Q18,16 26,11" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
          <path d="M15,15 H21 L25,25 Q18,27 11,25 Z" fill={tone} />
          <path d="M16,25 L14,31 M20,25 L26,28" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "archery":
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <circle cx="17" cy="19" r="11" stroke="#F8FAFC" strokeWidth="1.5" />
          <circle cx="17" cy="19" r="7" stroke="#38BDF8" strokeWidth="1.5" />
          <circle cx="17" cy="19" r="3" fill={tone} />
          <path d="M17,19 L30,7" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className="h-8 w-8 shrink-0" fill="none" aria-hidden>
          <rect x="6" y="7" width="24" height="19" rx="3" fill="#132238" stroke="#D97706" strokeWidth="1.6" />
          <path d="M9,23 L15,15 L20,20 L24,17 L27,23" stroke={tone} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="12" r="2.5" fill="#FACC15" />
        </svg>
      );
  }
}

export default function CoreValuesShowcase() {
  const containerRef = useRef<HTMLDivElement>(null);
  const mentorSectionRef = useRef<HTMLElement>(null);
  const dualSectionRef = useRef<HTMLElement>(null);
  const resourcesSectionRef = useRef<HTMLElement>(null);

  useIsomorphicLayoutEffect(() => {
    const container = containerRef.current;
    const mentorSec = mentorSectionRef.current;
    const dualSec = dualSectionRef.current;
    const resSec = resourcesSectionRef.current;
    if (!container || !mentorSec || !dualSec || !resSec) return;

    gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin, MotionPathPlugin);

    const mm = gsap.matchMedia();

    mm.add(
      {
        isDesktop: "(min-width: 1024px)",
        reduceMotion: "(prefers-reduced-motion: reduce)",
      },
      (context) => {
        const { isDesktop, reduceMotion } = context.conditions ?? {};

        if (reduceMotion) {
          gsap.set("[data-cv-reveal]", { autoAlpha: 1, clearProps: "transform" });
          gsap.set("[data-draw-path]", { drawSVG: "0% 100%" });
          gsap.set("[data-note-card]", { clearProps: "transform,opacity" });
          return;
        }

        // Section headings — SplitText mask reveal triggered cleanly on scroll
        const splitInstances: SplitText[] = [];
        gsap.utils.toArray<HTMLElement>("[data-cv-heading]", container).forEach((heading) => {
          const split = SplitText.create(heading, {
            type: "words",
            mask: "words",
            autoSplit: true,
            onSplit(self) {
              return gsap.from(self.words, {
                yPercent: 110,
                autoAlpha: 0,
                duration: 0.72,
                stagger: 0.04,
                ease: "expo.out",
                scrollTrigger: {
                  trigger: heading,
                  start: "top 86%",
                  once: true,
                },
              });
            },
          });
          splitInstances.push(split);
        });

        // ── SECTION 3: One-on-One Seeker & Mentor (Pinned Bridge on Desktop, Reveal on Mobile) ──
        const forwardPath = mentorSec.querySelector("#synapse-forward");
        const returnPath = mentorSec.querySelector("#synapse-return");
        const dotA = mentorSec.querySelector("[data-synapse-dot-a]");
        const dotB = mentorSec.querySelector("[data-synapse-dot-b]");
        const masteryRing = mentorSec.querySelector("[data-mastery-ring]");
        const mentorSteps = gsap.utils.toArray<HTMLElement>("[data-mentor-step]", mentorSec);

        if (isDesktop && forwardPath && returnPath && dotA && dotB && masteryRing) {
          gsap.set([forwardPath, returnPath, masteryRing], { drawSVG: "0% 0%" });
          gsap.set([dotA, dotB], { autoAlpha: 0 });

          const mentorPinTl = gsap.timeline({
            scrollTrigger: {
              trigger: mentorSec,
              start: "top top",
              end: "+=1100",
              pin: true,
              scrub: 0.8,
              anticipatePin: 1,
            },
          });

          mentorPinTl
            .to(forwardPath, { drawSVG: "0% 100%", duration: 0.38, ease: "none" }, 0)
            .set(dotA, { autoAlpha: 1 }, 0.04)
            .to(
              dotA,
              {
                duration: 0.42,
                ease: "none",
                motionPath: {
                  path: "#synapse-forward",
                  align: "#synapse-forward",
                  alignOrigin: [0.5, 0.5],
                },
              },
              0.04,
            )
            .fromTo(
              mentorSteps[0],
              { opacity: 0.45, y: 12 },
              { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" },
              0.05,
            )
            .to(returnPath, { drawSVG: "0% 100%", duration: 0.38, ease: "none" }, 0.44)
            .set(dotB, { autoAlpha: 1 }, 0.48)
            .to(
              dotB,
              {
                duration: 0.42,
                ease: "none",
                motionPath: {
                  path: "#synapse-return",
                  align: "#synapse-return",
                  alignOrigin: [0.5, 0.5],
                },
              },
              0.48,
            )
            .fromTo(
              mentorSteps[1],
              { opacity: 0.45, y: 12 },
              { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" },
              0.44,
            )
            .to(masteryRing, { drawSVG: "0% 100%", duration: 0.24, ease: "power2.out" }, 0.76)
            .fromTo(
              mentorSteps[2],
              { opacity: 0.45, y: 12 },
              { opacity: 1, y: 0, duration: 0.22, ease: "power2.out" },
              0.78,
            );
        } else if (forwardPath && returnPath && masteryRing) {
          gsap
            .timeline({
              scrollTrigger: { trigger: mentorSec, start: "top 75%", once: true },
            })
            .fromTo(
              [forwardPath, returnPath, masteryRing],
              { drawSVG: "0% 0%" },
              { drawSVG: "0% 100%", duration: 0.9, stagger: 0.16, ease: "power2.out" },
            )
            .from(
              mentorSteps,
              { y: 16, autoAlpha: 0, duration: 0.5, stagger: 0.12, ease: "power2.out" },
              0.2,
            );
        }

        // ── SECTION 4: Education & Alternate Skills (Counter-Gliding Scrubbed Dual Lanes) ──
        const eduLane = dualSec.querySelector("[data-lane-edu]");
        const altLane = dualSec.querySelector("[data-lane-alt]");
        const balanceLine = dualSec.querySelector("[data-balance-line]");

        if (eduLane && altLane && balanceLine) {
          gsap.fromTo(
            eduLane,
            { xPercent: isDesktop ? 5 : 2 },
            {
              xPercent: isDesktop ? -14 : -8,
              ease: "none",
              scrollTrigger: {
                trigger: dualSec,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.65,
              },
            },
          );

          gsap.fromTo(
            altLane,
            { xPercent: isDesktop ? -14 : -8 },
            {
              xPercent: isDesktop ? 5 : 2,
              ease: "none",
              scrollTrigger: {
                trigger: dualSec,
                start: "top bottom",
                end: "bottom top",
                scrub: 0.65,
              },
            },
          );

          gsap.fromTo(
            balanceLine,
            { drawSVG: "0% 0%" },
            {
              drawSVG: "0% 100%",
              ease: "none",
              scrollTrigger: {
                trigger: dualSec,
                start: "top 80%",
                end: "bottom 40%",
                scrub: 0.6,
              },
            },
          );
        }

        // ── SECTION 5: Free Open Resources (Unfurling Book SVG + Expanding Stacked Grid) ──
        const noteCards = gsap.utils.toArray<HTMLElement>("[data-note-card]", resSec);
        const bookPaths = gsap.utils.toArray<SVGElement>("[data-open-book-path]", resSec);

        const resTl = gsap.timeline({
          scrollTrigger: {
            trigger: resSec,
            start: "top 74%",
            end: "center 45%",
            scrub: isDesktop ? 0.65 : false,
            once: !isDesktop,
          },
        });

        if (bookPaths.length) {
          resTl.fromTo(
            bookPaths,
            { drawSVG: "0% 0%" },
            { drawSVG: "0% 100%", duration: 0.65, stagger: 0.06, ease: "power2.out" },
            0,
          );
        }

        if (noteCards.length) {
          resTl.fromTo(
            noteCards,
            {
              y: (i) => 28 + (i % 2) * 18,
              rotation: (i) => (i % 2 === 0 ? -4 : 4),
              scale: 0.92,
              autoAlpha: 0.35,
            },
            {
              y: 0,
              rotation: 0,
              scale: 1,
              autoAlpha: 1,
              duration: 0.75,
              stagger: 0.09,
              ease: "expo.out",
            },
            0.08,
          );
        }

        return () => {
          splitInstances.forEach((s) => s.revert());
        };
      },
      containerRef,
    );

    return () => {
      mm.revert();
    };
  }, []);

  return (
    <div ref={containerRef} id="core-values">
      {/* ── SECTION 3: ONE-ON-ONE SEEKER & MENTOR (PINNED SYNAPSE BRIDGE) ── */}
      <section
        ref={mentorSectionRef}
        aria-labelledby="cv-mentor-heading"
        className="border-b border-ink-600/50 bg-ink-900 py-20 text-paper sm:py-24 lg:py-16"
      >
        <div className="mx-auto flex max-w-7xl flex-col justify-center px-4 sm:px-6 lg:min-h-[calc(100svh-4rem)] lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="cv-mentor-heading"
              data-cv-heading
              style={{ textWrap: "wrap" }}
              className="font-display text-section font-semibold leading-[1.06] tracking-tight text-paper"
            >
              One-on-one pairing between seeker and practitioner.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-200 sm:text-base">
              Real skill transfers directly from someone still building, playing, and refining their craft — not a script read on camera.
            </p>
          </div>

          {/* Interactive Dual-Node Bridge */}
          <div className="mt-10 grid items-center gap-6 lg:mt-12 lg:grid-cols-[1fr_1.45fr_1fr]">
            {/* Left Node: Seeker */}
            <div className="rounded-2xl border border-ink-500/50 bg-ink-950/90 p-6 shadow-elev2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-sky-400">
                  Seeker
                </span>
                <span className="h-2.5 w-2.5 rounded-full bg-sky-400" aria-hidden />
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-paper">
                Active Learner
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-200">
                Brings live drafts, broken code, or rough takes seeking honest feedback rather than generic answers.
              </p>
            </div>

            {/* Center SVG Synapse Bridge */}
            <div className="relative flex items-center justify-center py-2">
              <svg
                aria-hidden="true"
                viewBox="0 0 440 200"
                className="w-full max-w-md"
                fill="none"
              >
                {/* Guide dashed track */}
                <path
                  d="M22,66 C140,16 300,16 418,66"
                  stroke="#415A77"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />
                <path
                  d="M418,134 C300,184 140,184 22,134"
                  stroke="#415A77"
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                />

                {/* Animated Forward Bridge: Seeker -> Mentor */}
                <path
                  id="synapse-forward"
                  data-draw-path
                  d="M22,66 C140,16 300,16 418,66"
                  stroke="#38BDF8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Animated Return Bridge: Mentor -> Seeker */}
                <path
                  id="synapse-return"
                  data-draw-path
                  d="M418,134 C300,184 140,184 22,134"
                  stroke="#10B981"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Center Mastery Ring */}
                <circle
                  cx="220"
                  cy="100"
                  r="34"
                  fill="#0D1B2A"
                  stroke="#415A77"
                  strokeWidth="1.5"
                />
                <circle
                  data-mastery-ring
                  data-draw-path
                  cx="220"
                  cy="100"
                  r="34"
                  stroke="#FBBF24"
                  strokeWidth="3"
                />
                <path
                  d="M208,100 L217,109 L234,90"
                  stroke="#10B981"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Traveling Signal Packets */}
                <circle data-synapse-dot-a cx="22" cy="66" r="6.5" fill="#FDE68A" />
                <circle data-synapse-dot-b cx="418" cy="134" r="6.5" fill="#34D399" />
              </svg>
            </div>

            {/* Right Node: 1-on-1 Mentor */}
            <div className="rounded-2xl border border-brand-500/50 bg-ink-950/90 p-6 shadow-elev2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-brand-300">
                  1-on-1 Mentor
                </span>
                <span className="h-2.5 w-2.5 rounded-full bg-brand-400" aria-hidden />
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-paper">
                Working Practitioner
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-200">
                Critiques technique in real time, guides architecture decisions, and earns through dedicated teaching.
              </p>
            </div>
          </div>

          {/* Progressive 3-Step Strip */}
          <div className="mt-8 grid gap-4 sm:grid-cols-3 lg:mt-10">
            {MENTOR_STEPS.map((step) => (
              <div
                key={step.num}
                data-mentor-step
                className="rounded-xl border border-ink-600/50 bg-ink-950/75 p-5"
              >
                <span className="font-mono text-xs font-bold text-brand-300">{step.num}</span>
                <h4 className="mt-1.5 font-display text-base font-semibold text-paper">
                  {step.title}
                </h4>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-200 sm:text-sm">
                  {step.body}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/courses"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
            >
              <span>Find your mentor</span>
              <ArrowForward fontSize="small" aria-hidden />
            </Link>
            <Link
              href="/mentor"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-ink-500/70 bg-ink-950/60 px-6 text-sm font-semibold text-paper transition-colors hover:bg-ink-950"
            >
              Apply to teach 1-on-1
            </Link>
          </div>
        </div>
      </section>

      {/* ── SECTION 4: EDUCATION & ALTERNATE SKILLS (COUNTER-GLIDING DUAL LANES) ── */}
      <section
        ref={dualSectionRef}
        aria-labelledby="cv-dual-heading"
        className="relative overflow-hidden border-b border-rule bg-paper-2 py-20 text-ink sm:py-28"
      >
        {/* Vertical Emerald Balance Axis Behind Both Lanes */}
        <svg
          aria-hidden="true"
          viewBox="0 0 12 420"
          className="pointer-events-none absolute left-1/2 top-0 hidden h-full w-3 -translate-x-1/2 lg:block"
          fill="none"
        >
          <path
            data-balance-line
            data-draw-path
            d="M6,0 V420"
            stroke="#038C3E"
            strokeOpacity="0.28"
            strokeWidth="2.5"
            strokeDasharray="8 6"
          />
        </svg>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2
              id="cv-dual-heading"
              data-cv-heading
              style={{ textWrap: "wrap" }}
              className="font-display text-section font-semibold leading-[1.06] tracking-tight text-ink-900"
            >
              Education and alternate skills on equal footing.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-ink-2">
              Software, AI, and engineering sit side by side with music, dance, pottery, and sport — planned with the same structure and mastery bar.
            </p>
          </div>
        </div>

        {/* Counter-Gliding Tracks Driven Directly by Lenis Vertical Scroll */}
        <div className="mt-12 space-y-5">
          {/* Lane 1: Education */}
          <div data-lane-edu className="flex w-max gap-4 px-6 sm:px-10 will-change-transform">
            {[...EDU_TRACK_CARDS, ...EDU_TRACK_CARDS].map((card, i) => (
              <Link
                key={`edu-${card.id}-${i}`}
                href="/courses?type=EDUCATION"
                className="group flex w-72 shrink-0 items-center justify-between gap-3.5 rounded-2xl border border-ink-600/40 bg-ink-950 p-5 text-paper shadow-elev2 transition-transform duration-200 hover:-translate-y-1 sm:w-80"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <TrackCardIcon id={card.id} tone={card.tone} />
                  <div className="min-w-0">
                    <span
                      style={{ color: card.tone }}
                      className="font-mono text-[11px] font-bold uppercase tracking-wider"
                    >
                      {card.tag}
                    </span>
                    <h3 className="mt-0.5 truncate font-display text-base font-semibold text-paper">
                      {card.title}
                    </h3>
                  </div>
                </div>
                <ArrowForward sx={{ fontSize: 16, color: card.tone }} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>

          {/* Lane 2: Alternate Skills */}
          <div data-lane-alt className="flex w-max gap-4 px-6 sm:px-10 will-change-transform">
            {[...ALT_TRACK_CARDS, ...ALT_TRACK_CARDS].map((card, i) => (
              <Link
                key={`alt-${card.id}-${i}`}
                href="/courses?type=ALTERNATIVE_EDUCATION"
                className="group flex w-72 shrink-0 items-center justify-between gap-3.5 rounded-2xl border border-brand-500/35 bg-[#102029] p-5 text-paper shadow-elev2 transition-transform duration-200 hover:-translate-y-1 sm:w-80"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <TrackCardIcon id={card.id} tone={card.tone} />
                  <div className="min-w-0">
                    <span
                      style={{ color: card.tone }}
                      className="font-mono text-[11px] font-bold uppercase tracking-wider"
                    >
                      {card.tag}
                    </span>
                    <h3 className="mt-0.5 truncate font-display text-base font-semibold text-paper">
                      {card.title}
                    </h3>
                  </div>
                </div>
                <ArrowForward sx={{ fontSize: 16, color: card.tone }} aria-hidden className="shrink-0 transition-transform group-hover:translate-x-0.5" />
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-10 flex justify-center px-4">
          <Link
            href="/courses"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-7 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
          >
            <span>Browse all courses</span>
            <ArrowForward fontSize="small" aria-hidden />
          </Link>
        </div>
      </section>

      {/* ── SECTION 5: FREE OPEN RESOURCES (UNFURLING NOTES + STACKED DECK EXPANSION) ── */}
      <section
        ref={resourcesSectionRef}
        aria-labelledby="cv-resources-heading"
        className="bg-ink-950 py-20 text-paper sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {/* Animated Open Book SVG */}
              <svg
                aria-hidden="true"
                viewBox="0 0 120 72"
                className="mb-6 h-14 w-24"
                fill="none"
              >
                <path
                  data-open-book-path
                  data-draw-path
                  d="M60,18 V62 M60,18 C46,10 22,10 10,18 V62 C22,54 46,54 60,62 C74,54 98,54 110,62 V18 C98,10 74,10 60,18 Z"
                  stroke="#10B981"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
                <path
                  data-open-book-path
                  data-draw-path
                  d="M22,28 H46 M22,38 H46 M74,28 H98 M74,38 H92"
                  stroke="#38BDF8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                <path
                  data-open-book-path
                  data-draw-path
                  d="M84,12 C84,6 92,4 96,9"
                  stroke="#FBBF24"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>

              <h2
                id="cv-resources-heading"
                data-cv-heading
                style={{ textWrap: "wrap" }}
                className="font-display text-section font-semibold leading-[1.06] tracking-tight text-paper"
              >
                Free resources stay open to everyone.
              </h2>
              <p className="mt-5 max-w-[44ch] text-base leading-relaxed text-ink-200">
                Curiosity should not hit a paywall or login prompt on day one. Explore structured field notes, study tutorials, and practice exercises across every discipline free of charge.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  href="/resources"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-800 active:scale-[0.97]"
                >
                  <span>Read free notes</span>
                  <ArrowForward fontSize="small" aria-hidden />
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-200 underline decoration-ink-400 underline-offset-4 transition-colors hover:text-paper hover:decoration-paper"
                >
                  Create free account &rarr;
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {OPEN_NOTES.map((item) => (
                <Link
                  key={item.num}
                  href={item.slug}
                  data-note-card
                  className="group flex flex-col justify-between rounded-2xl border border-ink-600/50 bg-ink-900/90 p-6 transition-colors duration-200 hover:border-brand-500/70 hover:bg-ink-900"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        style={{ color: item.accent }}
                        className="font-mono text-xs font-bold"
                      >
                        {item.num}
                      </span>
                      <span className="text-xs font-medium text-ink-300 transition-colors group-hover:text-brand-300">
                        Open &rarr;
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-semibold text-paper">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-200">{item.note}</p>
                  </div>
                  <div
                    style={{ backgroundColor: item.accent }}
                    className="mt-5 h-0.5 w-10 rounded-full transition-all duration-300 group-hover:w-20"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
