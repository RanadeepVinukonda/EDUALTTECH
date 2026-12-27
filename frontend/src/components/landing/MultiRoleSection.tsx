"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { Flip } from "gsap/Flip";
import { ensureGsapRuntime, observeSectionVisibility } from "@/lib/gsapRuntime";

type RoleView = "seeker" | "dual" | "mentor";

interface RoleStateConfig {
  id: RoleView;
  tabLabel: string;
  headline: string;
  description: string;
  exampleLeft: string;
  exampleRight: string;
  ctaHref: string;
  ctaLabel: string;
}

const ROLE_STATES: Record<RoleView, RoleStateConfig> = {
  seeker: {
    id: "seeker",
    tabLabel: "As a Seeker",
    headline: "Learn directly from someone still building.",
    description:
      "Inside any course you enroll in, you enter as a Seeker — submitting rough code, prototypes, or studio takes for unscripted critique rather than passive multiple-choice quizzes.",
    exampleLeft: "Course A · Seeker seat active",
    exampleRight: "Receiving practitioner feedback",
    ctaHref: "/courses",
    ctaLabel: "Browse courses to learn",
  },
  dual: {
    id: "dual",
    tabLabel: "Both at Once",
    headline: "Switch roles per course on the same account.",
    description:
      "One role never boxes you in permanently. You can enroll as a Seeker in Applied AI while teaching Acoustic Guitar or Systems Engineering as a paid Mentor — never mixed in the same batch, always fluid across crafts.",
    exampleLeft: "Course A · Enrolled as Seeker",
    exampleRight: "Course B · Teaching as Mentor",
    ctaHref: "/courses",
    ctaLabel: "Explore both tracks",
  },
  mentor: {
    id: "mentor",
    tabLabel: "As a Mentor",
    headline: "Get paid to pass on craft you actually practise.",
    description:
      "Where you hold real fluency, apply to lead your own cohort — setting project benchmarks, reviewing seeker drafts 1-on-1, and earning directly from every batch you guide.",
    exampleLeft: "Practitioner review loop",
    exampleRight: "Course B · Mentor seat active",
    ctaHref: "/mentor",
    ctaLabel: "Apply to mentor a skill",
  },
};

const ORDER: readonly RoleView[] = ["seeker", "dual", "mentor"];

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function MultiRoleSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dynamicHeadlineRef = useRef<HTMLHeadingElement>(null);
  const dynamicBodyRef = useRef<HTMLParagraphElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const lastScrollViewRef = useRef<RoleView>("dual");
  const hasInteractedRef = useRef(false);

  const [roleView, setRoleView] = useState<RoleView>("dual");
  const active = ROLE_STATES[roleView];

  const handleSelectRole = (next: RoleView, manual = true) => {
    if (manual) hasInteractedRef.current = true;
    if (next === roleView) return;
    if (typeof window !== "undefined" && document.querySelector("[data-role-indicator]")) {
      flipStateRef.current = Flip.getState("[data-role-indicator]");
    }
    setRoleView(next);
  };

  // GSAP Flip underline + SVG Focus Shift whenever roleView changes
  useIsomorphicLayoutEffect(() => {
    const svg = svgRef.current;
    const headline = dynamicHeadlineRef.current;
    const body = dynamicBodyRef.current;
    if (!svg) return;

    ensureGsapRuntime();

    if (flipStateRef.current) {
      Flip.from(flipStateRef.current, {
        targets: "[data-role-indicator]",
        duration: 0.42,
        ease: "power3.out",
        absolute: true,
      });
      flipStateRef.current = null;
    }

    const seekerNode = svg.querySelector("[data-seeker-node]");
    const mentorNode = svg.querySelector("[data-mentor-node]");
    const aperture = svg.querySelector("[data-role-aperture]");
    const leftLoop = svg.querySelector("[data-loop-left]");
    const rightLoop = svg.querySelector("[data-loop-right]");

    const duration = 0.6;

    if (seekerNode && mentorNode && aperture && leftLoop && rightLoop) {
      if (roleView === "seeker") {
        gsap.to(seekerNode, { scale: 1.09, opacity: 1, svgOrigin: "210 155", duration, ease: "elastic.out(1, 0.65)" });
        gsap.to(mentorNode, { scale: 0.92, opacity: 0.42, svgOrigin: "630 155", duration, ease: "power2.out" });
        gsap.to(aperture, { x: -210, duration, ease: "power3.out" });
        gsap.to(leftLoop, { strokeOpacity: 1, strokeWidth: 3.5, duration });
        gsap.to(rightLoop, { strokeOpacity: 0.25, strokeWidth: 1.8, duration });
      } else if (roleView === "mentor") {
        gsap.to(seekerNode, { scale: 0.92, opacity: 0.42, svgOrigin: "210 155", duration, ease: "power2.out" });
        gsap.to(mentorNode, { scale: 1.09, opacity: 1, svgOrigin: "630 155", duration, ease: "elastic.out(1, 0.65)" });
        gsap.to(aperture, { x: 210, duration, ease: "power3.out" });
        gsap.to(leftLoop, { strokeOpacity: 0.25, strokeWidth: 1.8, duration });
        gsap.to(rightLoop, { strokeOpacity: 1, strokeWidth: 3.5, duration });
      } else {
        gsap.to(seekerNode, { scale: 1, opacity: 1, svgOrigin: "210 155", duration, ease: "power2.out" });
        gsap.to(mentorNode, { scale: 1, opacity: 1, svgOrigin: "630 155", duration, ease: "power2.out" });
        gsap.to(aperture, { x: 0, duration, ease: "power3.out" });
        gsap.to([leftLoop, rightLoop], { strokeOpacity: 0.92, strokeWidth: 3, duration });
      }
    }

    if (headline && body) {
      gsap.to(headline, {
        duration: 0.5,
        ease: "power2.out",
        scrambleText: {
          text: ROLE_STATES[roleView].headline,
          chars: "01<>/◎✦",
          revealDelay: 0.04,
          speed: 0.55,
        },
      });
      gsap.fromTo(
        body,
        { y: 10, autoAlpha: 0.4 },
        { y: 0, autoAlpha: 1, duration: 0.42, ease: "expo.out", clearProps: "transform,opacity" },
      );
    }
  }, [roleView]);

  // Lenis + GSAP ScrollTrigger Choreography
  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    const svg = svgRef.current;
    if (!section || !heading || !svg) return;

    ensureGsapRuntime();

    const mm = gsap.matchMedia();

    mm.add(
      {
        isDesktop: "(min-width: 1024px)",
      },
      () => {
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
              onComplete: () => self.revert(),
              scrollTrigger: {
                trigger: heading,
                start: "top 86%",
                once: true,
              },
            });
          },
        });

        // Scrubbed Figure-8 Draw + Center Identity Ring Unlock as user scrolls with Lenis
        const infTl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top 75%",
            end: "center 40%",
            scrub: 0.7,
          },
        });

        infTl
          .fromTo(
            "[data-inf-draw]",
            { drawSVG: "0% 0%" },
            { drawSVG: "0% 100%", duration: 0.75, stagger: 0.08, ease: "power1.inOut" },
            0,
          )
          .fromTo(
            "[data-center-ring]",
            { drawSVG: "0% 0%" },
            { drawSVG: "0% 100%", duration: 0.55, ease: "power2.out" },
            0.25,
          );

        // Gentle scroll-guided perspective hint across section (respects manual clicks)
        const stageScroll = ScrollTrigger.create({
          trigger: section,
          start: "top 68%",
          end: "bottom 30%",
          onUpdate: (self) => {
            if (hasInteractedRef.current) return;
            const p = self.progress;
            const desired: RoleView = p < 0.28 ? "seeker" : p < 0.72 ? "dual" : "mentor";
            if (desired !== lastScrollViewRef.current) {
              lastScrollViewRef.current = desired;
              if (document.querySelector("[data-role-indicator]")) {
                flipStateRef.current = Flip.getState("[data-role-indicator]");
              }
              setRoleView(desired);
            }
          },
        });

        // Continuous Orbital Signal Packets flowing cleanly around BOTH loops (paused off-screen!)
        const ambient: gsap.core.Animation[] = [];
        const loopPath = svg.querySelector("#infinity-orbit");
        const dotSeeker = svg.querySelector("[data-packet-seeker]");
        const dotMentor = svg.querySelector("[data-packet-mentor]");

        if (loopPath && dotSeeker && dotMentor) {
          ambient.push(
            gsap.to(dotSeeker, {
              duration: 5.4,
              repeat: -1,
              ease: "none",
              paused: true,
              motionPath: {
                path: "#infinity-orbit",
                align: "#infinity-orbit",
                alignOrigin: [0.5, 0.5],
              },
            }),
          );
          ambient.push(
            gsap.to(dotMentor, {
              duration: 5.4,
              repeat: -1,
              ease: "none",
              paused: true,
              motionPath: {
                path: "#infinity-orbit",
                align: "#infinity-orbit",
                alignOrigin: [0.5, 0.5],
                start: 0.5,
                end: 1.5,
              },
            }),
          );
        }

        const codeCursor = svg.querySelector("[data-seeker-cursor]");
        if (codeCursor) {
          ambient.push(
            gsap.to(codeCursor, {
              opacity: 0.15,
              duration: 0.5,
              repeat: -1,
              yoyo: true,
              ease: "steps(2)",
              paused: true,
            }),
          );
        }

        const mentorWaves = gsap.utils.toArray<SVGElement>("[data-mentor-wave]", svg);
        if (mentorWaves.length) {
          ambient.push(
            gsap.to(mentorWaves, {
              scaleY: (i: number) => 0.4 + (i % 3) * 0.2,
              transformOrigin: "50% 100%",
              duration: 0.5,
              stagger: { each: 0.12, repeat: -1, yoyo: true },
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const stopObserving = observeSectionVisibility(section, (visible) => {
          ambient.forEach((a) => (visible ? a.resume() : a.pause()));
        });

        return () => {
          stopObserving();
          ambient.forEach((a) => a.kill());
          stageScroll.kill();
          split.revert();
        };
      },
      sectionRef,
    );

    return () => {
      mm.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="multi-role"
      aria-labelledby="multirole-heading"
      className="border-b border-rule bg-paper py-20 text-ink sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Clean Editorial Header */}
        <div className="mx-auto max-w-2xl text-center">
          <h2
            ref={headingRef}
            id="multirole-heading"
            style={{ textWrap: "wrap" }}
            className="font-display text-section font-semibold leading-[1.04] tracking-tight text-ink-900"
          >
            One identity. Both sides of the craft.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-ink-2 sm:text-base">
            Roles belong to each course, not permanently to a user — learn as a curious seeker in one field and mentor as a practitioner in another.
          </p>
        </div>

        {/* Centerpiece Kinetic Infinity Loop Stage (Pure SVG Craft, Zero Card Clutter) */}
        <div className="mt-10 sm:mt-12">
          <svg
            ref={svgRef}
            viewBox="0 0 840 310"
            className="mx-auto h-auto w-full max-w-[820px] select-none"
            fill="none"
            role="img"
            aria-label="Interactive figure-eight diagram illustrating one account acting as both Seeker and Mentor across different courses"
          >
            {/* Static Subtle Infinity Guide */}
            <path
              id="infinity-orbit"
              d="M420,155 C345,46 105,46 105,155 C105,264 345,264 420,155 C495,46 735,46 735,155 C735,264 495,264 420,155 Z"
              stroke="#D7DCD8"
              strokeWidth="2"
              strokeDasharray="6 6"
            />

            {/* Animated Left Loop (Seeker Track) */}
            <path
              data-loop-left
              data-inf-draw
              d="M420,155 C345,46 105,46 105,155 C105,264 345,264 420,155"
              stroke="#0284C7"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* Animated Right Loop (Mentor Track) */}
            <path
              data-loop-right
              data-inf-draw
              d="M420,155 C495,46 735,46 735,155 C735,264 495,264 420,155"
              stroke="#038C3E"
              strokeWidth="3"
              strokeLinecap="round"
            />

            {/* Sliding Role Aperture Highlight */}
            <g data-role-aperture>
              <circle cx="420" cy="155" r="56" stroke="#1B263B" strokeOpacity="0.16" strokeWidth="1.5" strokeDasharray="4 4" />
            </g>

            {/* Left Interactive Node: Seeker Domain (centered cleanly inside left loop wing) */}
            <g
              data-seeker-node
              onClick={() => handleSelectRole("seeker")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectRole("seeker");
                }
              }}
              aria-label="Inspect Seeker perspective"
              className="cursor-pointer focus:outline-none"
            >
              <circle cx="210" cy="155" r="56" fill="#0D1B2A" stroke="#38BDF8" strokeWidth="2.4" />
              {/* Code Terminal / Craft Sketch inside Seeker Node */}
              <rect x="177" y="132" width="66" height="46" rx="8" fill="#132238" stroke="#415A77" strokeWidth="1.5" />
              <path d="M193,149 L185,155 L193,161 M212,147 L206,163 M218,149 L226,155 L218,161" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path data-seeker-cursor d="M232,149 V161" stroke="#22C55E" strokeWidth="2.6" strokeLinecap="round" />
            </g>

            {/* Center Node: Single Unified EduAltTech Identity ("You") */}
            <g
              onClick={() => handleSelectRole("dual")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectRole("dual");
                }
              }}
              aria-label="Inspect Dual-Role unified identity"
              className="cursor-pointer focus:outline-none"
            >
              <circle cx="420" cy="155" r="46" fill="#0D1B2A" stroke="#415A77" strokeWidth="2" />
              <circle
                data-center-ring
                cx="420"
                cy="155"
                r="38"
                stroke="#10B981"
                strokeWidth="3.2"
                strokeLinecap="round"
                transform="rotate(-90 420 155)"
              />
              {/* Human Identity Silhouette */}
              <circle cx="420" cy="144" r="8" fill="#FDE68A" />
              <path d="M405,172 C405,161 435,161 435,172" stroke="#F7F8F6" strokeWidth="3" strokeLinecap="round" />
            </g>

            {/* Right Interactive Node: Mentor Domain (centered cleanly inside right loop wing) */}
            <g
              data-mentor-node
              onClick={() => handleSelectRole("mentor")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectRole("mentor");
                }
              }}
              aria-label="Inspect Mentor perspective"
              className="cursor-pointer focus:outline-none"
            >
              <circle cx="630" cy="155" r="56" fill="#0D1B2A" stroke="#10B981" strokeWidth="2.4" />
              {/* Live Audio / Critique Check & Studio Waves inside Mentor Node */}
              <rect x="604" y="144" width="6" height="22" rx="3" data-mentor-wave fill="#FBBF24" />
              <rect x="615" y="136" width="6" height="30" rx="3" data-mentor-wave fill="#10B981" />
              <rect x="626" y="140" width="6" height="26" rx="3" data-mentor-wave fill="#38BDF8" />
              <path d="M641,155 L647,161 L659,147" stroke="#34D399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </g>

            {/* Continuous Flowing Role Tokens */}
            <circle data-packet-seeker cx="105" cy="155" r="6" fill="#38BDF8" stroke="#F7F8F6" strokeWidth="1.5" />
            <circle data-packet-mentor cx="735" cy="155" r="6" fill="#10B981" stroke="#F7F8F6" strokeWidth="1.5" />
          </svg>

          {/* Clean HTML Dual-Domain Context Labels Aligned Beneath SVG */}
          <div className="mx-auto mt-2 grid max-w-[820px] grid-cols-3 gap-2 text-center text-xs font-medium text-ink-2 sm:text-sm">
            <span className={roleView === "mentor" ? "opacity-45 transition-opacity" : "font-semibold text-ink-900 transition-opacity"}>
              {active.exampleLeft}
            </span>
            <span className="font-semibold text-brand-700">Single Profile</span>
            <span className={roleView === "seeker" ? "opacity-45 transition-opacity" : "font-semibold text-ink-900 transition-opacity"}>
              {active.exampleRight}
            </span>
          </div>
        </div>

        {/* Clean Hairline Underline Role Selector (Zero Slop Pills) */}
        <div
          role="tablist"
          aria-label="Inspect role perspective"
          className="mx-auto mt-10 flex max-w-md items-center justify-center border-b border-rule"
        >
          {ORDER.map((key) => {
            const item = ROLE_STATES[key];
            const selected = roleView === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleSelectRole(key)}
                className={`relative flex-1 cursor-pointer py-3 text-center text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:text-sm ${
                  selected ? "text-ink-900" : "text-muted hover:text-ink-900"
                }`}
              >
                {item.tabLabel}
                {selected && (
                  <span
                    data-role-indicator
                    aria-hidden="true"
                    className="absolute inset-x-3 -bottom-px h-0.5 bg-brand-700"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Focused Dynamic Narrative + Action */}
        <div className="mx-auto mt-8 max-w-2xl text-center">
          <h3
            ref={dynamicHeadlineRef}
            className="font-display text-xl font-semibold tracking-tight text-ink-900 sm:text-2xl"
          >
            {active.headline}
          </h3>
          <p
            ref={dynamicBodyRef}
            className="mt-3 text-sm leading-relaxed text-ink-2 sm:text-base"
          >
            {active.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-5">
            <Link
              href={active.ctaHref}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand-700 px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-800 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              <span>{active.ctaLabel}</span>
              <ArrowForward fontSize="small" aria-hidden />
            </Link>
            <Link
              href="/about"
              className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-2 underline decoration-rule underline-offset-4 transition-colors hover:text-ink-900 hover:decoration-ink-900"
            >
              How courses work &rarr;
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
