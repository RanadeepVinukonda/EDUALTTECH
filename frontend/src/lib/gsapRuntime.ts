"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { Flip } from "gsap/Flip";

let initialized = false;

/**
 * Registers core GSAP plugins once and applies GPU-compositor & ScrollTrigger
 * defaults across the entire app so current and upcoming animations run sleekly
 * with minimal layout/paint overhead.
 */
export function ensureGsapRuntime() {
  if (typeof window === "undefined") return;
  if (initialized) return;

  gsap.registerPlugin(
    ScrollTrigger,
    SplitText,
    DrawSVGPlugin,
    MotionPathPlugin,
    ScrambleTextPlugin,
    Flip,
  );

  gsap.config({
    force3D: true,
    nullTargetWarn: false,
  });

  ScrollTrigger.config({
    ignoreMobileResize: true,
    limitCallbacks: true,
  });

  initialized = true;
}

/**
 * Runs a callback only while `element` is within `rootMargin` of the viewport
 * AND the browser tab is active (`!document.hidden`). Guarantees zero off-screen
 * ticker work for ambient loops across Hero and upcoming sections.
 */
export function observeSectionVisibility(
  element: Element,
  onVisibilityChange: (visible: boolean) => void,
  rootMargin = "140px 0px",
) {
  let intersecting = false;
  let lastState = false;

  const notify = () => {
    const next = intersecting && !document.hidden;
    if (next !== lastState) {
      lastState = next;
      onVisibilityChange(next);
    }
  };

  const io = new IntersectionObserver(
    ([entry]) => {
      intersecting = entry.isIntersecting;
      notify();
    },
    { threshold: 0.01, rootMargin },
  );

  io.observe(element);
  document.addEventListener("visibilitychange", notify);

  return () => {
    io.disconnect();
    document.removeEventListener("visibilitychange", notify);
  };
}

/**
 * Shared compositor-only staggered float helper (x / y transforms only, zero paint).
 */
export function createAmbientFloat(
  targets: gsap.TweenTarget,
  {
    y = 6,
    duration = 2.6,
    stagger = 0.22,
    paused = true,
  }: { y?: number; duration?: number; stagger?: number; paused?: boolean } = {},
) {
  return gsap.to(targets, {
    y: (i: number) => (i % 2 === 0 ? -y : y),
    duration,
    stagger: { each: stagger, repeat: -1, yoyo: true },
    ease: "sine.inOut",
    force3D: true,
    paused,
  });
}
