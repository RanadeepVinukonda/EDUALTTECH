"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { ensureGsapRuntime } from "@/lib/gsapRuntime";
import CourseCardLive from "@/components/landing/CourseCardLive";
import type { CourseListItem, CourseType } from "@/lib/types";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function CourseTrackFlipSection({
  educationCourses,
  alternateCourses,
}: {
  educationCourses?: CourseListItem[];
  alternateCourses?: CourseListItem[];
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const tabsWrapRef = useRef<HTMLDivElement>(null);
  const underlineRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<Record<CourseType, HTMLButtonElement | null>>({
    EDUCATION: null,
    ALTERNATIVE_EDUCATION: null,
  });

  const hasSwitchedRef = useRef(false);

  const [activeTrack, setActiveTrack] = useState<CourseType>("EDUCATION");

  const liveEdu = educationCourses && educationCourses.length > 0 ? educationCourses : null;
  const liveAlt = alternateCourses && alternateCourses.length > 0 ? alternateCourses : null;

  const isEdu = activeTrack === "EDUCATION";
  const displayLiveCourses = isEdu ? liveEdu : liveAlt;

  const moveUnderline = useCallback((track: CourseType, immediate = false) => {
    const wrap = tabsWrapRef.current;
    const bar = underlineRef.current;
    const targetBtn = tabRefs.current[track];
    if (!wrap || !bar || !targetBtn) return;

    const wrapRect = wrap.getBoundingClientRect();
    const btnRect = targetBtn.getBoundingClientRect();
    const x = btnRect.left - wrapRect.left;

    if (immediate) {
      gsap.set(bar, { x, width: btnRect.width });
    } else {
      gsap.to(bar, { x, width: btnRect.width, duration: 0.34, ease: "power3.out", overwrite: "auto" });
    }
  }, []);

  // Scroll entry choreography
  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    const deck = deckRef.current;
    if (!section || !heading || !deck) return;

    ensureGsapRuntime();
    moveUnderline("EDUCATION", true);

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

      const plates = gsap.utils.toArray<HTMLElement>("[data-flip-plate]", deck);
      if (plates.length) {
        gsap.fromTo(
          plates,
          { rotateX: 20, y: 24, autoAlpha: 0 },
          {
            rotateX: 0,
            y: 0,
            autoAlpha: 1,
            duration: 0.62,
            stagger: 0.075,
            ease: "expo.out",
            clearProps: "transform,opacity,visibility",
            scrollTrigger: {
              trigger: deck,
              start: "top 84%",
              once: true,
            },
          },
        );
      }

      return () => {
        split.revert();
      };
    }, sectionRef);

    const onResize = () => moveUnderline(activeTrack, true);
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      ctx.revert();
    };
  }, [moveUnderline]);

  // 3D Flip-in animation whenever track changes
  useIsomorphicLayoutEffect(() => {
    moveUnderline(activeTrack, false);
    if (!hasSwitchedRef.current) return;

    const deck = deckRef.current;
    if (!deck) return;
    ensureGsapRuntime();

    const plates = gsap.utils.toArray<HTMLElement>("[data-flip-plate]", deck);
    if (!plates.length) return;

    gsap.killTweensOf(plates);
    gsap.fromTo(
      plates,
      { rotateX: 60, y: 12, autoAlpha: 0 },
      {
        rotateX: 0,
        y: 0,
        autoAlpha: 1,
        stagger: 0.045,
        duration: 0.38,
        ease: "back.out(1.25)",
        clearProps: "transform,opacity,visibility",
      },
    );
  }, [activeTrack, moveUnderline]);

  const handleSwitchTrack = (nextTrack: CourseType) => {
    if (nextTrack === activeTrack) return;
    const deck = deckRef.current;
    if (!deck) {
      setActiveTrack(nextTrack);
      return;
    }

    ensureGsapRuntime();
    hasSwitchedRef.current = true;
    moveUnderline(nextTrack, false);

    const plates = gsap.utils.toArray<HTMLElement>("[data-flip-plate]", deck);
    if (!plates.length) {
      setActiveTrack(nextTrack);
      return;
    }

    gsap.killTweensOf(plates);
    gsap.to(plates, {
      rotateX: -60,
      y: -8,
      autoAlpha: 0,
      stagger: 0.03,
      duration: 0.16,
      ease: "power2.in",
      onComplete: () => {
        setActiveTrack(nextTrack);
      },
    });
  };

  return (
    <section
      ref={sectionRef}
      id="courses-showcase"
      aria-labelledby="courses-showcase-heading"
      className="border-b border-rule bg-paper-2 py-20 text-ink sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header + Underlined Discipline Switcher */}
        <div className="flex flex-col gap-6 border-b border-rule pb-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              ref={headingRef}
              id="courses-showcase-heading"
              style={{ textWrap: "wrap" }}
              className="max-w-[18ch] font-display text-section font-semibold leading-[1.05] tracking-tight text-ink-900"
            >
              Explore cohorts by discipline.
            </h2>
            <p className="mt-2.5 max-w-[54ch] text-sm leading-relaxed text-ink-2 sm:text-base">
              {isEdu
                ? "Mentor-led AI engineering, software architecture, and analytical foundations."
                : "Practitioner studios across music, classical dance, wheel pottery, and athletics."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 sm:gap-6">
            <div
              ref={tabsWrapRef}
              role="tablist"
              aria-label="Course discipline tracks"
              className="relative flex min-w-0 items-center gap-4 border-b border-rule sm:gap-6"
            >
              <button
                ref={(el) => {
                  tabRefs.current.EDUCATION = el;
                }}
                type="button"
                role="tab"
                aria-selected={isEdu}
                onClick={() => handleSwitchTrack("EDUCATION")}
                className={`whitespace-nowrap pb-3 font-display text-sm font-semibold transition-colors sm:text-base ${
                  isEdu ? "text-ink-900" : "text-slate-500 hover:text-ink-900"
                }`}
              >
                <span className="sm:hidden">Education</span>
                <span className="hidden sm:inline">Education · Tech &amp; Pro</span>
              </button>

              <button
                ref={(el) => {
                  tabRefs.current.ALTERNATIVE_EDUCATION = el;
                }}
                type="button"
                role="tab"
                aria-selected={!isEdu}
                onClick={() => handleSwitchTrack("ALTERNATIVE_EDUCATION")}
                className={`whitespace-nowrap pb-3 font-display text-sm font-semibold transition-colors sm:text-base ${
                  !isEdu ? "text-ink-900" : "text-slate-500 hover:text-ink-900"
                }`}
              >
                <span className="sm:hidden">Alt Edu</span>
                <span className="hidden sm:inline">Alternate · Arts &amp; Sport</span>
              </button>

              <span
                ref={underlineRef}
                aria-hidden="true"
                className="pointer-events-none absolute bottom-[-1px] left-0 h-[3px] bg-brand-600"
              />
            </div>

            <Link
              href={isEdu ? "/courses?type=EDUCATION" : "/courses?type=ALTERNATIVE_EDUCATION"}
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-800"
            >
              <span>All courses</span>
              <ArrowForward fontSize="inherit" aria-hidden />
            </Link>
          </div>
        </div>

        {/* 3D Flip Plate Grid using EduAltTech CourseCard styling */}
        <div
          ref={deckRef}
          className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          style={{ perspective: "1200px" }}
        >
          {displayLiveCourses ? (
            displayLiveCourses.slice(0, 4).map((course) => (
              <div
                key={`${activeTrack}-${course.slug}`}
                data-flip-plate
                style={{ transformStyle: "preserve-3d" }}
                className="flex flex-col"
              >
                <CourseCardLive course={course} className="h-full" />
              </div>
            ))
          ) : (
            <div className="col-span-full rounded-2xl border border-rule bg-paper px-6 py-10 text-center text-sm text-ink-2">
              Published courses in this track will appear here automatically.{" "}
              <Link href="/courses" className="font-semibold text-brand-700 hover:underline">
                Browse catalogue
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
