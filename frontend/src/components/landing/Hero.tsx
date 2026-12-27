"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import {
  createAmbientFloat,
  ensureGsapRuntime,
  observeSectionVisibility,
} from "@/lib/gsapRuntime";

type TrackMode = "edu" | "alt";

const TRACK_MODES: Record<
  TrackMode,
  {
    id: TrackMode;
    headlineDynamic: string;
    subcopy: string;
    ctaLabel: string;
    href: string;
    bgHex: string;
  }
> = {
  edu: {
    id: "edu",
    headlineDynamic: "Think in systems. Build what scales.",
    subcopy:
      "Mentor-led cohorts where analytical rigor meets real-world engineering — from first principles and intelligent machines to resilient architectures.",
    ctaLabel: "Explore tech courses",
    href: "/courses?type=EDUCATION",
    bgHex: "#0D1B2A",
  },
  alt: {
    id: "alt",
    headlineDynamic: "Move with rhythm. Shape by hand.",
    subcopy:
      "Practitioner-led studios built on disciplined practice — uniting expressive craft, visual storytelling, physical endurance, and live performance.",
    ctaLabel: "Explore alternate arts",
    href: "/courses?type=ALTERNATIVE_EDUCATION",
    bgHex: "#102029",
  },
};

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function Hero() {
  const rootRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const lineStaticRef = useRef<HTMLSpanElement>(null);
  const lineDynamicRef = useRef<HTMLSpanElement>(null);
  const subcopyRef = useRef<HTMLParagraphElement>(null);
  const ctaRef = useRef<HTMLAnchorElement>(null);
  const bgFieldRef = useRef<SVGSVGElement>(null);
  const splitStaticRef = useRef<SplitText | null>(null);
  const splitDynamicRef = useRef<SplitText | null>(null);
  const hasMountedRef = useRef(false);
  const didIntroRef = useRef(false);
  const eduAnimsRef = useRef<gsap.core.Animation[]>([]);
  const altAnimsRef = useRef<gsap.core.Animation[]>([]);
  const isOnscreenRef = useRef(true);

  const [mode, setMode] = useState<TrackMode>("edu");
  const [isCompact, setIsCompact] = useState(false);
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const syncTrackPools = (targetMode: TrackMode, visible: boolean) => {
    eduAnimsRef.current.forEach((a) => (visible && targetMode === "edu" ? a.resume() : a.pause()));
    altAnimsRef.current.forEach((a) => (visible && targetMode === "alt" ? a.resume() : a.pause()));
  };

  const active = TRACK_MODES[mode];

  // Track compact (< lg) viewport so mobile/tablet gets a crisp portrait SVG stage
  useIsomorphicLayoutEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setIsCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Initial Mount Choreography + Bespoke Symbol Animations + Pointer Parallax + Scroll
  useIsomorphicLayoutEffect(() => {
    const root = rootRef.current;
    const content = contentRef.current;
    const staticLine = lineStaticRef.current;
    const dynamicLine = lineDynamicRef.current;
    const bgField = bgFieldRef.current;
    if (!root || !content || !staticLine || !dynamicLine || !bgField) return;

    ensureGsapRuntime();

    const mm = gsap.matchMedia();

    mm.add(
      {
        base: "(min-width: 0px)",
        canHover: "(hover: hover) and (pointer: fine)",
      },
      (context) => {
        const { canHover } = context.conditions ?? {};
        const currentMode = modeRef.current;
        const activeGroup = currentMode === "edu" ? "[data-edu-group]" : "[data-alt-group]";
        const hiddenGroup = currentMode === "edu" ? "[data-alt-group]" : "[data-edu-group]";
        const activeStroke = currentMode === "edu" ? "[data-edu-stroke]" : "[data-alt-stroke]";
        const hiddenStroke = currentMode === "edu" ? "[data-alt-stroke]" : "[data-edu-stroke]";
        const activeFill = currentMode === "edu" ? "[data-edu-fill]" : "[data-alt-fill]";

        gsap.set(activeGroup, { autoAlpha: 1 });
        gsap.set(hiddenGroup, { autoAlpha: 0 });
        gsap.set(hiddenStroke, { drawSVG: "0% 0%" });

        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });

        tl.fromTo(
          activeStroke,
          { drawSVG: "0% 0%" },
          {
            drawSVG: "0% 100%",
            duration: 1.0,
            stagger: 0.018,
            ease: "power2.inOut",
          },
          0,
        ).from(
          activeFill,
          {
            scale: 0.65,
            autoAlpha: 0,
            transformOrigin: "50% 50%",
            duration: 0.45,
            stagger: 0.025,
            ease: "back.out(1.6)",
          },
          0.25,
        );

        let splitStatic: SplitText | null = null;
        let splitDynamic: SplitText | null = null;

        if (!didIntroRef.current) {
          didIntroRef.current = true;
          splitStatic = SplitText.create(staticLine, {
            type: "words,chars",
            mask: "words",
            autoSplit: true,
            aria: "auto",
            onSplit(self) {
              return gsap.from(self.chars, {
                yPercent: 115,
                autoAlpha: 0,
                duration: 0.72,
                stagger: 0.014,
                ease: "expo.out",
                onComplete: () => self.revert(),
              });
            },
          });
          splitStaticRef.current = splitStatic;

          splitDynamic = SplitText.create(dynamicLine, {
            type: "words,chars",
            mask: "words",
            autoSplit: true,
            aria: "auto",
            onSplit(self) {
              return gsap.from(self.chars, {
                yPercent: 115,
                autoAlpha: 0,
                duration: 0.76,
                delay: 0.14,
                stagger: 0.014,
                ease: "expo.out",
                onComplete: () => self.revert(),
              });
            },
          });
          splitDynamicRef.current = splitDynamic;

          tl.fromTo(
            "[data-hero-reveal]",
            { y: 12, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.48,
              delay: 0.16,
              stagger: 0.06,
              ease: "power2.out",
              clearProps: "transform,opacity,visibility",
              overwrite: "auto",
            },
          );
        } else {
          gsap.set("[data-hero-reveal]", {
            opacity: 1,
            visibility: "visible",
            y: 0,
            clearProps: "transform,opacity,visibility",
          });
        }

        // ── Track-Partitioned Ambient Pools (ONLY the active visible track runs) ──
        const eduAnims: gsap.core.Animation[] = [];
        const altAnims: gsap.core.Animation[] = [];

        // 1. Batched compositor-only floats per track group
        const eduFloatTargets = gsap.utils.toArray<SVGElement>("[data-edu-group] [data-float-motif]", root);
        if (eduFloatTargets.length) {
          eduAnims.push(createAmbientFloat(eduFloatTargets, { y: 5.5, duration: 2.5, stagger: 0.24 }));
        }
        const altFloatTargets = gsap.utils.toArray<SVGElement>("[data-alt-group] [data-float-motif]", root);
        if (altFloatTargets.length) {
          altAnims.push(createAmbientFloat(altFloatTargets, { y: 5.5, duration: 2.5, stagger: 0.24 }));
        }

        // 2. Edu Pool (staggered batch tweens instead of N separate loop tweens)
        const cursorEl = root.querySelector("[data-code-cursor]");
        if (cursorEl) {
          eduAnims.push(
            gsap.to(cursorEl, {
              opacity: 0.15,
              duration: 0.5,
              repeat: -1,
              yoyo: true,
              ease: "steps(2)",
              paused: true,
            }),
          );
        }

        const aiSignal = root.querySelector("[data-ai-signal]");
        if (aiSignal) {
          eduAnims.push(
            gsap.fromTo(
              aiSignal,
              { scale: 0.8, opacity: 0.9, transformOrigin: "50% 50%" },
              {
                scale: 1.95,
                opacity: 0,
                transformOrigin: "50% 50%",
                duration: 1.7,
                repeat: -1,
                ease: "power1.out",
                paused: true,
              },
            ),
          );
        }

        const aiEyes = gsap.utils.toArray<SVGElement>("[data-ai-eye]", root);
        if (aiEyes.length) {
          eduAnims.push(
            gsap.to(aiEyes, {
              scaleY: 0.15,
              transformOrigin: "50% 50%",
              duration: 0.12,
              repeat: -1,
              repeatDelay: 3.2,
              yoyo: true,
              ease: "power1.inOut",
              paused: true,
            }),
          );
        }

        const aiLeds = gsap.utils.toArray<SVGElement>("[data-ai-led]", root);
        if (aiLeds.length) {
          eduAnims.push(
            gsap.to(aiLeds, {
              opacity: 0.3,
              duration: 0.48,
              stagger: { each: 0.12, repeat: -1, yoyo: true },
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const mathTracer = root.querySelector("[data-math-tracer]");
        if (mathTracer && root.querySelector("#math-parabola")) {
          eduAnims.push(
            gsap.to(mathTracer, {
              duration: 3,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
              motionPath: {
                path: "#math-parabola",
                align: "#math-parabola",
                alignOrigin: [0.5, 0.5],
              },
            }),
          );
        }

        gsap.utils.toArray<SVGElement>("[data-atom-electron]", root).forEach((el, idx) => {
          const orbitId = `#atom-orbit-${idx + 1}`;
          if (root.querySelector(orbitId)) {
            eduAnims.push(
              gsap.to(el, {
                duration: 2.8 + idx * 0.45,
                repeat: -1,
                ease: "none",
                paused: true,
                motionPath: {
                  path: orbitId,
                  align: orbitId,
                  alignOrigin: [0.5, 0.5],
                },
              }),
            );
          }
        });

        const gearA = root.querySelector("[data-gear-a]");
        const gearB = root.querySelector("[data-gear-b]");
        if (gearA) {
          eduAnims.push(
            gsap.to(gearA, {
              rotation: 360,
              svgOrigin: "690 732",
              duration: 7,
              repeat: -1,
              ease: "none",
              paused: true,
            }),
          );
        }
        if (gearB) {
          eduAnims.push(
            gsap.to(gearB, {
              rotation: -360,
              svgOrigin: "744 742",
              duration: 5.25,
              repeat: -1,
              ease: "none",
              paused: true,
            }),
          );
        }

        const cloudUp = root.querySelector("[data-cloud-up]");
        const cloudDown = root.querySelector("[data-cloud-down]");
        if (cloudUp) {
          eduAnims.push(
            gsap.to(cloudUp, {
              y: -7,
              opacity: 0.45,
              duration: 1.1,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }
        if (cloudDown) {
          eduAnims.push(
            gsap.to(cloudDown, {
              y: 7,
              opacity: 0.45,
              duration: 1.1,
              delay: 0.55,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const chartBars = gsap.utils.toArray<SVGElement>("[data-chart-bar]", root);
        if (chartBars.length) {
          eduAnims.push(
            gsap.to(chartBars, {
              scaleY: (i: number) => 0.55 + (i % 3) * 0.14,
              transformOrigin: "50% 100%",
              duration: 1.25,
              stagger: { each: 0.2, repeat: -1, yoyo: true },
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const rocketFlame = root.querySelector("[data-rocket-flame]");
        if (rocketFlame) {
          eduAnims.push(
            gsap.to(rocketFlame, {
              scaleY: 1.28,
              scaleX: 0.86,
              opacity: 0.72,
              transformOrigin: "50% 0%",
              duration: 0.34,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        // 3. Alt-Edu Pool (only resumes when mode === "alt")
        const swimmerBody = root.querySelector("[data-swimmer-body]");
        if (swimmerBody) {
          altAnims.push(
            gsap.to(swimmerBody, {
              x: 14,
              y: -3,
              duration: 2.1,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const swimmerArm = root.querySelector("[data-swimmer-arm]");
        if (swimmerArm) {
          altAnims.push(
            gsap.to(swimmerArm, {
              rotation: 34,
              transformOrigin: "15% 80%",
              duration: 0.7,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const swimWaves = gsap.utils.toArray<SVGElement>("[data-swim-wave]", root);
        if (swimWaves.length) {
          altAnims.push(
            gsap.to(swimWaves, {
              x: (i: number) => (i % 2 === 0 ? 10 : -10),
              duration: 1.8,
              stagger: { each: 0.2, repeat: -1, yoyo: true },
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const musicBeats = gsap.utils.toArray<SVGElement>("[data-music-beat]", root);
        if (musicBeats.length > 0) {
          const musicTl = gsap.timeline({ repeat: -1, paused: true });
          musicBeats.forEach((note, idx) => {
            const beatTime = idx * 0.34;
            musicTl
              .to(
                note,
                {
                  y: -12,
                  scale: 1.1,
                  rotation: idx % 2 === 0 ? -5 : 5,
                  transformOrigin: "50% 60%",
                  duration: 0.17,
                  ease: "power2.out",
                },
                beatTime,
              )
              .to(
                note,
                {
                  y: 0,
                  scale: 1,
                  rotation: 0,
                  transformOrigin: "50% 60%",
                  duration: 0.26,
                  ease: "back.out(2.2)",
                },
                beatTime + 0.17,
              );
          });
          musicTl
            .to(
              musicBeats,
              { y: -7, duration: 0.14, stagger: 0.04, ease: "power2.out" },
              musicBeats.length * 0.34 + 0.05,
            )
            .to(musicBeats, { y: 0, duration: 0.28, stagger: 0.04, ease: "back.out(2)" }, ">");
          altAnims.push(musicTl);
        }

        const clapperArm = root.querySelector("[data-clapper-arm]");
        if (clapperArm) {
          const clapTl = gsap.timeline({ repeat: -1, repeatDelay: 2.1, paused: true });
          clapTl
            .to(clapperArm, {
              rotation: -24,
              transformOrigin: "0% 100%",
              duration: 0.45,
              ease: "power2.out",
            })
            .to(clapperArm, {
              rotation: 0,
              transformOrigin: "0% 100%",
              duration: 0.12,
              ease: "power4.in",
            });
          altAnims.push(clapTl);
        }

        const archeryArrow = root.querySelector("[data-archery-arrow]");
        const targetBoard = root.querySelector<SVGElement>("[data-target-board]");
        const targetImpact = root.querySelector("[data-target-impact]");
        if (archeryArrow && targetBoard && targetImpact) {
          const hitOrigin = targetBoard.getAttribute("data-origin") ?? "1014 56";
          const archeryTl = gsap.timeline({ repeat: -1, repeatDelay: 1.5, paused: true });
          archeryTl
            .set(archeryArrow, { x: 42, y: -32, opacity: 0, rotation: 0, svgOrigin: hitOrigin })
            .set(targetImpact, { scale: 0.25, opacity: 0, svgOrigin: hitOrigin })
            .to(archeryArrow, { x: 34, y: -26, opacity: 1, duration: 0.22, ease: "power1.out" })
            .to(archeryArrow, { x: 0, y: 0, duration: 0.16, ease: "power4.in" })
            .fromTo(
              targetImpact,
              { scale: 0.25, opacity: 0.95, svgOrigin: hitOrigin },
              { scale: 1.85, opacity: 0, duration: 0.5, ease: "power2.out" },
            )
            .to(
              targetBoard,
              { x: -4, y: 3, scale: 0.94, svgOrigin: hitOrigin, duration: 0.08, ease: "power2.in" },
              "<",
            )
            .to(targetBoard, {
              x: 0,
              y: 0,
              scale: 1,
              svgOrigin: hitOrigin,
              duration: 0.42,
              ease: "elastic.out(1.2, 0.35)",
            })
            .to(
              archeryArrow,
              { rotation: -5, svgOrigin: hitOrigin, duration: 0.07, ease: "power1.out" },
              "<-0.38",
            )
            .to(archeryArrow, { rotation: 4, svgOrigin: hitOrigin, duration: 0.09, ease: "sine.inOut" })
            .to(archeryArrow, { rotation: -2, svgOrigin: hitOrigin, duration: 0.09, ease: "sine.inOut" })
            .to(archeryArrow, { rotation: 0, svgOrigin: hitOrigin, duration: 0.12, ease: "sine.out" })
            .to(archeryArrow, { opacity: 1, duration: 1.2 });
          altAnims.push(archeryTl);
        }

        const dancerBody = root.querySelector("[data-dancer-figure]");
        if (dancerBody) {
          altAnims.push(
            gsap.to(dancerBody, {
              rotation: 3.5,
              y: -4,
              transformOrigin: "50% 85%",
              duration: 1.6,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const dancerRibbon = root.querySelector("[data-dancer-ribbon]");
        if (dancerRibbon) {
          altAnims.push(
            gsap.to(dancerRibbon, {
              scaleY: 1.14,
              rotation: 5,
              transformOrigin: "0% 15%",
              duration: 1.25,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const guitarStrings = gsap.utils.toArray<SVGElement>("[data-guitar-string]", root);
        if (guitarStrings.length) {
          altAnims.push(
            gsap.to(guitarStrings, {
              x: (i: number) => (i % 2 === 0 ? 1.6 : -1.6),
              duration: 0.14,
              stagger: { each: 0.03, repeat: -1, yoyo: true },
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const shutterBtn = root.querySelector("[data-cam-shutter]");
        const camIris = root.querySelector("[data-cam-iris]");
        const camFlash = root.querySelector("[data-cam-flash]");
        if (shutterBtn && camIris && camFlash) {
          const camTl = gsap.timeline({ repeat: -1, repeatDelay: 2.0, paused: true });
          camTl
            .to(shutterBtn, { y: 3, duration: 0.1, ease: "power2.in" })
            .to(
              camIris,
              { scale: 0.4, transformOrigin: "50% 50%", duration: 0.12, ease: "power2.in" },
              "<",
            )
            .fromTo(
              camFlash,
              { scale: 0.4, opacity: 0.95, transformOrigin: "50% 50%" },
              {
                scale: 1.8,
                opacity: 0,
                transformOrigin: "50% 50%",
                duration: 0.45,
                ease: "power2.out",
              },
              "<0.04",
            )
            .to(shutterBtn, { y: 0, duration: 0.16, ease: "power2.out" }, "<0.06")
            .to(
              camIris,
              { scale: 1, transformOrigin: "50% 50%", duration: 0.24, ease: "back.out(1.7)" },
              "<",
            );
          altAnims.push(camTl);
        }

        const paintBrush = root.querySelector("[data-paint-brush]");
        const paintMountain = root.querySelector("#paint-mountain-path");
        const paintRiver = root.querySelector("#paint-river-path");
        const paintSun = root.querySelector<SVGElement>("[data-paint-sun]");
        const paintMountainFill = root.querySelector("[data-paint-mountain-fill]");
        if (paintBrush && paintMountain && paintRiver && paintSun && paintMountainFill) {
          gsap.set([paintMountain, paintRiver], { drawSVG: "0% 100%" });
          gsap.set(paintMountainFill, { opacity: 0.6 });
          gsap.set(paintSun, { scale: 1, opacity: 1, transformOrigin: "50% 50%" });
          altAnims.push(
            gsap.to(paintBrush, {
              x: 8,
              y: -5,
              rotation: -6,
              transformOrigin: "10% 90%",
              duration: 1.8,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const eqBars = gsap.utils.toArray<SVGElement>("[data-eq-bar]", root);
        if (eqBars.length) {
          altAnims.push(
            gsap.to(eqBars, {
              scaleY: (i: number) => 0.3 + (i % 3) * 0.22,
              transformOrigin: "50% 100%",
              duration: 0.42,
              stagger: { each: 0.09, repeat: -1, yoyo: true },
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        const sportsBall = root.querySelector("[data-sports-ball]");
        if (sportsBall && root.querySelector("#sports-trajectory")) {
          altAnims.push(
            gsap.to(sportsBall, {
              duration: 2.3,
              repeat: -1,
              yoyo: true,
              ease: "power1.inOut",
              paused: true,
              motionPath: {
                path: "#sports-trajectory",
                align: "#sports-trajectory",
                alignOrigin: [0.5, 0.5],
              },
            }),
          );
        }

        const potteryWheel = root.querySelector("[data-pottery-wheel]");
        if (potteryWheel) {
          altAnims.push(
            gsap.to(potteryWheel, {
              scaleX: 0.86,
              transformOrigin: "50% 50%",
              duration: 0.75,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              paused: true,
            }),
          );
        }

        eduAnimsRef.current = eduAnims;
        altAnimsRef.current = altAnims;
        syncTrackPools(currentMode, isOnscreenRef.current);

        const stopObserving = observeSectionVisibility(root, (visible) => {
          isOnscreenRef.current = visible;
          syncTrackPools(modeRef.current, visible);
        });

        gsap.to(content, {
          y: -14,
          ease: "none",
          scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: 0.75 },
        });

        const listeners: Array<() => void> = [];
        if (canHover) {
          const farLayer = root.querySelector("[data-parallax-far]");
          const nearLayer = root.querySelector("[data-parallax-near]");
          const farX = farLayer ? gsap.quickTo(farLayer, "x", { duration: 0.65, ease: "power3.out" }) : null;
          const farY = farLayer ? gsap.quickTo(farLayer, "y", { duration: 0.65, ease: "power3.out" }) : null;
          const nearX = nearLayer ? gsap.quickTo(nearLayer, "x", { duration: 0.45, ease: "power3.out" }) : null;
          const nearY = nearLayer ? gsap.quickTo(nearLayer, "y", { duration: 0.45, ease: "power3.out" }) : null;

          let cachedRootRect: DOMRect | null = null;
          const syncRootRect = () => {
            cachedRootRect = root.getBoundingClientRect();
          };

          const onMove = (e: PointerEvent) => {
            if (!isOnscreenRef.current) return;
            const r = cachedRootRect ?? root.getBoundingClientRect();
            cachedRootRect = r;
            const nx = (e.clientX - r.left) / r.width - 0.5;
            const ny = (e.clientY - r.top) / r.height - 0.5;
            farX?.(nx * -8);
            farY?.(ny * -6);
            nearX?.(nx * 14);
            nearY?.(ny * 8);
          };
          const onLeave = () => {
            cachedRootRect = null;
            farX?.(0);
            farY?.(0);
            nearX?.(0);
            nearY?.(0);
          };

          root.addEventListener("pointerenter", syncRootRect, { passive: true });
          root.addEventListener("pointermove", onMove, { passive: true });
          root.addEventListener("pointerleave", onLeave, { passive: true });
          window.addEventListener("resize", syncRootRect, { passive: true });
          listeners.push(() => {
            root.removeEventListener("pointerenter", syncRootRect);
            root.removeEventListener("pointermove", onMove);
            root.removeEventListener("pointerleave", onLeave);
            window.removeEventListener("resize", syncRootRect);
          });

          const cta = ctaRef.current;
          if (cta) {
            const ctaX = gsap.quickTo(cta, "x", { duration: 0.35, ease: "power3.out" });
            const ctaY = gsap.quickTo(cta, "y", { duration: 0.35, ease: "power3.out" });
            let cachedCtaRect: DOMRect | null = null;
            const syncCtaRect = () => {
              cachedCtaRect = cta.getBoundingClientRect();
            };
            const onCtaMove = (e: PointerEvent) => {
              const r = cachedCtaRect ?? cta.getBoundingClientRect();
              cachedCtaRect = r;
              ctaX(((e.clientX - r.left) / r.width - 0.5) * 14);
              ctaY(((e.clientY - r.top) / r.height - 0.5) * 9);
            };
            const onCtaLeave = () => {
              cachedCtaRect = null;
              ctaX(0);
              ctaY(0);
            };
            cta.addEventListener("pointerenter", syncCtaRect, { passive: true });
            cta.addEventListener("pointermove", onCtaMove, { passive: true });
            cta.addEventListener("pointerleave", onCtaLeave, { passive: true });
            listeners.push(() => {
              cta.removeEventListener("pointerenter", syncCtaRect);
              cta.removeEventListener("pointermove", onCtaMove);
              cta.removeEventListener("pointerleave", onCtaLeave);
            });
          }
        }

        return () => {
          listeners.forEach((fn) => fn());
          stopObserving();
          eduAnims.forEach((anim) => anim.kill());
          altAnims.forEach((anim) => anim.kill());
          eduAnimsRef.current = [];
          altAnimsRef.current = [];
          splitStatic?.revert();
          splitDynamic?.revert();
        };
      },
      rootRef,
    );

    return () => {
      mm.revert();
    };
  }, [isCompact]);

  // Auto-cycle smoothly ONLY while Hero is visible onscreen (zero background churn offscreen)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden && isOnscreenRef.current) {
        setMode((prev) => (prev === "edu" ? "alt" : "edu"));
      }
    }, 7000);

    return () => {
      window.clearInterval(id);
    };
  }, []);

  // Manipulate FULL Background Symbol World AND Simple Hero Text on mode switch
  useIsomorphicLayoutEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }

    const root = rootRef.current;
    const dynamicLine = lineDynamicRef.current;
    if (!root || !dynamicLine) return;

    const target = TRACK_MODES[mode];

    // Activate ONLY the newly visible track's ambient pool immediately
    syncTrackPools(mode, isOnscreenRef.current);

    splitDynamicRef.current?.revert();
    splitDynamicRef.current = null;

    gsap.to(root, {
      backgroundColor: target.bgHex,
      duration: 0.75,
      ease: "power2.inOut",
    });

    const outGroups = mode === "alt" ? "[data-edu-group]" : "[data-alt-group]";
    const inGroups = mode === "alt" ? "[data-alt-group]" : "[data-edu-group]";
    const inStrokes = mode === "alt" ? "[data-alt-stroke]" : "[data-edu-stroke]";

    gsap.set(inStrokes, { drawSVG: "0% 100%" });

    const bgTl = gsap.timeline();
    bgTl
      .to(outGroups, {
        autoAlpha: 0,
        scale: 0.985,
        transformOrigin: "50% 50%",
        duration: 0.28,
        ease: "power2.in",
      })
      .fromTo(
        inGroups,
        { autoAlpha: 0, scale: 1.015, transformOrigin: "50% 50%" },
        {
          autoAlpha: 1,
          scale: 1,
          duration: 0.42,
          ease: "power2.out",
          clearProps: "scale",
        },
        "-=0.06",
      );

    if (splitStaticRef.current?.chars?.length) {
      gsap.fromTo(
        splitStaticRef.current.chars,
        { y: -8, opacity: 0.45 },
        {
          y: 0,
          opacity: 1,
          duration: 0.45,
          stagger: 0.012,
          ease: "power2.out",
          clearProps: "transform,opacity",
        },
      );
    }

    const textTl = gsap.timeline();
    textTl
      .to(dynamicLine, {
        duration: 0.62,
        ease: "power2.out",
        scrambleText: {
          text: target.headlineDynamic,
          chars: mode === "edu" ? "01<>/∑π{}" : "♪♫◎✦◌",
          revealDelay: 0.06,
          speed: 0.5,
        },
      })
      .fromTo(
        dynamicLine,
        { y: 14, opacity: 0.5 },
        { y: 0, opacity: 1, duration: 0.48, ease: "expo.out", clearProps: "transform,opacity" },
        0,
      );

    if (rootRef.current) {
      const revealEls = rootRef.current.querySelectorAll("[data-hero-reveal]");
      gsap.killTweensOf(revealEls);
      gsap.set(revealEls, {
        opacity: 1,
        visibility: "visible",
        y: 0,
        clearProps: "transform,opacity,visibility",
      });
    }

    if (subcopyRef.current) {
      gsap.fromTo(
        subcopyRef.current,
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.46, ease: "expo.out", clearProps: "transform,opacity,visibility" },
      );
    }

    if (ctaRef.current) {
      gsap.fromTo(
        ctaRef.current,
        { y: 5, opacity: 0.7 },
        { y: 0, opacity: 1, duration: 0.34, ease: "power2.out", clearProps: "transform,opacity,visibility" },
      );
    }
  }, [mode]);

  return (
    <section
      ref={rootRef}
      aria-labelledby="home-hero-title"
      className="relative flex min-h-[640px] flex-col items-center justify-center overflow-hidden border-b border-ink-600/60 bg-ink-950 text-paper sm:min-h-[720px] lg:min-h-[calc(100svh-4rem)]"
    >
      {isCompact ? (
        /* Mobile & Tablet Portrait SVG Stage (viewBox 430x840; top symbols y:20..168, bottom symbols y:656..820) */
        <svg
          key="compact-stage"
          ref={bgFieldRef}
          aria-hidden="true"
          viewBox="0 0 430 840"
          fill="none"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-95"
        >
          {/* ── MOBILE EDUCATION ── */}
          <g data-edu-group>
            {/* Top-Left: Coding Terminal (y:36..126) */}
            <g data-float-motif>
              <rect data-edu-fill x="16" y="36" width="136" height="90" rx="10" fill="#132238" fillOpacity="0.88" stroke="#415A77" strokeWidth="1.6" />
              <path data-edu-stroke d="M16,58 H152" stroke="#415A77" strokeWidth="1.4" />
              <circle data-edu-fill cx="30" cy="47" r="3" fill="#EF4444" />
              <circle data-edu-fill cx="41" cy="47" r="3" fill="#F59E0B" />
              <circle data-edu-fill cx="52" cy="47" r="3" fill="#22C55E" />
              <path data-edu-stroke d="M56,78 L38,93 L56,108 M84,74 L70,112 M96,78 L114,93 L96,108" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <path data-edu-stroke data-code-cursor d="M126,80 V106" stroke="#22C55E" strokeWidth="2.8" strokeLinecap="round" />
            </g>

            {/* Top-Center: CPU Microchip (y:28..104) */}
            <g data-float-motif>
              <rect data-edu-fill x="190" y="42" width="48" height="48" rx="8" fill="#1E293B" stroke="#64748B" strokeWidth="1.6" />
              <rect data-edu-fill x="203" y="55" width="22" height="22" rx="4" fill="#0F172A" stroke="#10B981" strokeWidth="1.6" />
              <path data-edu-stroke d="M202,42 V30 M214,42 V30 M226,42 V30 M202,90 V102 M214,90 V102 M226,90 V102 M190,54 H178 M190,66 H178 M190,78 H178 M238,54 H250 M238,66 H250 M238,78 H250" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Top-Right: Cool Robot Emoji Head (no arms/legs, ear sensors, visor eyes, LED smile, y:28..136) */}
            <g data-float-motif>
              <circle data-ai-signal cx="344" cy="34" r="7" stroke="#10B981" strokeWidth="1.8" />
              <path data-edu-stroke d="M344,60 V42" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
              <circle data-edu-fill cx="344" cy="34" r="5.5" fill="#10B981" stroke="#A7F3D0" strokeWidth="1" />
              {/* Flush Side Ear Sensors */}
              <rect data-edu-fill x="285" y="84" width="9" height="24" rx="4.5" fill="#F59E0B" />
              <rect data-edu-fill x="394" y="84" width="9" height="24" rx="4.5" fill="#F59E0B" />
              {/* Squircle Head */}
              <rect data-edu-fill x="294" y="60" width="100" height="74" rx="18" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.8" />
              {/* Dark Visor */}
              <rect data-edu-fill x="307" y="74" width="74" height="30" rx="10" fill="#0B1424" stroke="#38BDF8" strokeWidth="1.5" />
              <g data-ai-eye>
                <circle data-edu-fill cx="327" cy="89" r="6.5" fill="#22D3EE" />
                <circle cx="329" cy="86.5" r="2" fill="#E0F2FE" />
              </g>
              <g data-ai-eye>
                <circle data-edu-fill cx="361" cy="89" r="6.5" fill="#22D3EE" />
                <circle cx="363" cy="86.5" r="2" fill="#E0F2FE" />
              </g>
              {/* Robot Emoji LED Grille Mouth */}
              <rect data-edu-fill x="319" y="112" width="50" height="12" rx="6" fill="#0F172A" stroke="#818CF8" strokeWidth="1.3" />
              <path data-ai-led data-edu-stroke d="M331,113 V123 M340,113 V123 M348,113 V123 M357,113 V123" stroke="#38BDF8" strokeWidth="1.8" strokeLinecap="round" />
            </g>

            {/* Bottom-Left: Mathematics ∑, π, Parabola + Moving Tracer (y:678..804) */}
            <g data-float-motif>
              <path data-edu-stroke d="M84,778 V684 M74,768 H162" stroke="#60A5FA" strokeWidth="1.5" strokeLinecap="round" />
              <path id="math-parabola" data-edu-stroke d="M88,760 Q124,686 158,722" stroke="#FB7185" strokeWidth="2.2" strokeLinecap="round" />
              <circle data-math-tracer data-edu-fill cx="88" cy="760" r="4.5" fill="#34D399" stroke="#0D1B2A" strokeWidth="1.2" />
              <path data-edu-stroke d="M62,692 H22 L46,722 L22,752 H62" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path data-edu-stroke d="M22,774 H62 M34,774 V802 M50,774 V802" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
            </g>

            {/* Bottom-Center: Engineering Rocket + Exhaust Flame (y:678..800) */}
            <g data-float-motif>
              <path data-edu-stroke d="M196,742 C196,710 215,692 215,692 C215,692 234,710 234,742 L225,762 H205 Z" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.75" strokeLinejoin="round" />
              <path data-edu-stroke d="M196,742 L182,764 L203,754 M234,742 L248,764 L227,754" stroke="#EF4444" strokeWidth="2" strokeLinejoin="round" />
              <circle data-edu-fill cx="215" cy="726" r="6.5" fill="#38BDF8" stroke="#E2E8F0" strokeWidth="1.4" />
              <path data-rocket-flame data-edu-fill d="M207,764 L215,794 L223,764 Z" fill="#F59E0B" />
            </g>

            {/* Bottom-Right: Physics Atom with Orbiting Electrons (y:676..804) */}
            <g data-float-motif>
              <g transform="rotate(32 346 742)">
                <path id="atom-orbit-1" data-edu-stroke d="M286,742 A60,21 0 1,0 406,742 A60,21 0 1,0 286,742 Z" stroke="#38BDF8" strokeWidth="1.8" />
                <circle data-atom-electron data-edu-fill cx="406" cy="742" r="4.5" fill="#38BDF8" />
              </g>
              <g transform="rotate(-32 346 742)">
                <path id="atom-orbit-2" data-edu-stroke d="M286,742 A60,21 0 1,0 406,742 A60,21 0 1,0 286,742 Z" stroke="#A78BFA" strokeWidth="1.8" />
                <circle data-atom-electron data-edu-fill cx="286" cy="742" r="4.5" fill="#A78BFA" />
              </g>
              <g>
                <path id="atom-orbit-3" data-edu-stroke d="M325,742 A21,58 0 1,0 367,742 A21,58 0 1,0 325,742 Z" stroke="#10B981" strokeWidth="1.8" />
                <circle data-atom-electron data-edu-fill cx="346" cy="684" r="4.5" fill="#10B981" />
              </g>
              <circle data-edu-fill cx="346" cy="742" r="8" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.3" />
            </g>
          </g>

          {/* ── MOBILE ALTERNATE ── */}
          <g data-alt-group>
            {/* Top-Left: Multiple Rhythmic Music Notes (y:38..126) */}
            <g data-float-motif>
              <path data-alt-stroke d="M16,66 H156 M16,84 H156 M16,102 H156" stroke="#64748B" strokeOpacity="0.55" strokeWidth="1.2" />
              <g data-music-beat>
                <path data-alt-stroke d="M40,108 V54 L76,46 V100" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                <ellipse data-alt-fill cx="32" cy="108" rx="9" ry="6.5" fill="#FBBF24" />
                <ellipse data-alt-fill cx="68" cy="100" rx="9" ry="6.5" fill="#FB7185" />
              </g>
              <g data-music-beat>
                <path data-alt-stroke d="M104,94 V50 Q116,58 112,72" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
                <ellipse data-alt-fill cx="96" cy="94" rx="8.5" ry="6.2" fill="#38BDF8" />
              </g>
              <g data-music-beat>
                <path data-alt-stroke d="M132,106 V60 L156,52 V98" stroke="#10B981" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <ellipse data-alt-fill cx="125" cy="106" rx="8" ry="5.8" fill="#10B981" />
                <ellipse data-alt-fill cx="149" cy="98" rx="8" ry="5.8" fill="#A78BFA" />
              </g>
            </g>

            {/* Top-Center: Archery Target + Piercing Arrow (y:28..106) */}
            <g data-float-motif>
              <g data-target-board data-origin="215 74">
                <circle data-alt-fill cx="215" cy="74" r="24" fill="#0F172A" stroke="#F8FAFC" strokeOpacity="0.85" strokeWidth="1.6" />
                <circle data-alt-fill cx="215" cy="74" r="15.5" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.8" />
                <circle data-alt-fill cx="215" cy="74" r="7.5" fill="#EF4444" />
                <circle data-alt-fill cx="215" cy="74" r="3" fill="#FACC15" />
              </g>
              <circle data-target-impact cx="215" cy="74" r="18" stroke="#FDE68A" strokeWidth="2.2" opacity="0" />
              <g data-archery-arrow>
                <path d="M215,74 L256,42" stroke="#FBBF24" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M215,74 L221,67 M215,74 L224,73" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M246,49 L245,41 M246,49 L255,51 M253,44 L252,36 M253,44 L262,46" stroke="#FB7185" strokeWidth="1.8" strokeLinecap="round" />
              </g>
            </g>

            {/* Top-Right: Freestyle Swimmer + Pool Waves (y:44..128) */}
            <g data-float-motif>
              <path data-swim-wave data-alt-stroke d="M276,104 Q306,90 336,104 T396,104 T416,104" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
              <path data-swim-wave data-alt-stroke d="M286,122 Q316,108 346,122 T406,122" stroke="#0EA5E9" strokeWidth="2" strokeLinecap="round" />
              <g data-swimmer-body>
                <circle data-alt-fill cx="364" cy="78" r="10.5" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.3" />
                <path data-alt-stroke d="M294,94 C316,85 338,82 352,86" stroke="#F8FAFC" strokeWidth="4.6" strokeLinecap="round" />
                <path data-swimmer-arm data-alt-stroke d="M332,86 C346,58 372,52 388,68" stroke="#FDE68A" strokeWidth="3.6" strokeLinecap="round" />
              </g>
            </g>

            {/* Bottom-Left: Recognizable Dancer with Opaque Rose Dress & Ribbon (y:672..804) */}
            <g data-float-motif>
              <g data-dancer-figure>
                <path data-alt-stroke d="M58,744 L48,782 L42,798" stroke="#FDE68A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <path data-alt-stroke d="M62,744 Q82,750 106,730" stroke="#FDE68A" strokeWidth="2.8" strokeLinecap="round" />
                <ellipse data-alt-fill cx="40" cy="800" rx="4.5" ry="2.4" transform="rotate(-20 40 800)" fill="#FB7185" />
                <ellipse data-alt-fill cx="108" cy="728" rx="4.5" ry="2.4" transform="rotate(-32 108 728)" fill="#FB7185" />
                <path data-alt-stroke d="M60,696 V706" stroke="#FDE68A" strokeWidth="2.8" strokeLinecap="round" />
                <path data-alt-stroke d="M24,698 C38,708 50,708 60,705 C72,705 88,694 102,682" stroke="#FDE68A" strokeWidth="2.6" strokeLinecap="round" />
                <circle data-alt-fill cx="54" cy="680" r="4" fill="#78350F" stroke="#F59E0B" strokeWidth="1" />
                <circle data-alt-fill cx="60" cy="688" r="8.5" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.3" />
                <path data-alt-fill d="M53,706 H67 L64,726 H56 Z" fill="#E11D48" stroke="#FDA4AF" strokeWidth="1.2" strokeLinejoin="round" />
                <path data-alt-fill d="M56,726 L30,758 Q60,768 90,752 L64,726 Z" fill="#F43F5E" stroke="#FDA4AF" strokeWidth="1.5" strokeLinejoin="round" />
                <path data-dancer-ribbon data-alt-stroke d="M102,682 C120,672 136,690 142,714 C132,726 118,738 112,756" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
              </g>
            </g>

            {/* Bottom-Center: Real Camera Clicking (y:688..786) */}
            <g data-float-motif>
              <rect data-cam-shutter data-alt-fill x="176" y="704" width="14" height="5" rx="2" fill="#EF4444" />
              <path data-alt-stroke d="M196,709 L202,698 H228 L234,709" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" strokeLinejoin="round" />
              <rect data-alt-fill x="166" y="709" width="98" height="64" rx="10" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.6" />
              <rect data-alt-fill x="241" y="717" width="13" height="7" rx="2" fill="#FEF08A" />
              <g data-cam-flash opacity="0">
                <path d="M248,710 V696 M258,720 H272 M255,712 L267,700 M239,712 L227,700" stroke="#FEF08A" strokeWidth="2" strokeLinecap="round" />
              </g>
              <circle data-alt-fill cx="215" cy="741" r="19" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.8" />
              <circle data-cam-iris data-alt-fill cx="215" cy="741" r="9.5" fill="#2DD4BF" fillOpacity="0.45" stroke="#2DD4BF" strokeWidth="1.5" />
            </g>

            {/* Bottom-Right: Real-Time Painting Easel (y:668..812) */}
            <g data-float-motif>
              <path data-alt-stroke d="M312,774 L298,804 M390,774 L404,804 M351,664 V676" stroke="#D97706" strokeWidth="3" strokeLinecap="round" />
              <rect data-alt-fill x="292" y="676" width="118" height="98" rx="8" fill="#132238" stroke="#D97706" strokeWidth="2.2" />
              <path data-paint-mountain-fill d="M302,758 L334,712 L360,742 L380,722 L400,758 Z" fill="#0F766E" opacity="0.6" />
              <path id="paint-mountain-path" data-alt-stroke d="M302,758 L334,712 L360,742 L380,722 L400,758" stroke="#2DD4BF" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
              <path id="paint-river-path" data-alt-stroke d="M304,764 Q344,754 400,764" stroke="#38BDF8" strokeWidth="2.1" strokeLinecap="round" />
              <circle data-paint-sun data-alt-fill cx="382" cy="702" r="10.5" fill="#FACC15" />
              <path data-alt-stroke d="M284,774 H418" stroke="#F59E0B" strokeWidth="2.6" strokeLinecap="round" />
              <g transform="translate(338, 742)">
                <g data-paint-brush>
                  <path d="M0,0 L7,-8 L12,-3 L3,3 Z" fill="#FB7185" />
                  <path d="M8,-6 L24,-22" stroke="#FBBF24" strokeWidth="3.4" strokeLinecap="round" />
                </g>
              </g>
            </g>
          </g>
        </svg>
      ) : (
        /* Desktop Landscape Symbol Stage (viewBox 1440x800; empty center window x:305..1135, y:112..668) */
        <svg
          key="wide-stage"
          ref={bgFieldRef}
          aria-hidden="true"
          viewBox="0 0 1440 800"
          fill="none"
          preserveAspectRatio="xMidYMid meet"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-95"
        >
        {/* FAR PARALLAX LAYER (Top strip y: 14..100 and Bottom strip y: 682..786) */}
        <g data-parallax-far>
          {/* ── EDUCATION FAR ── */}
          <g data-edu-group>
            {/* Top-left-center: Code Braces { + } (y: 26..82) */}
            <g data-float-motif>
              <path data-edu-stroke d="M362,26 C348,26 352,48 340,54 C352,60 348,82 362,82" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
              <path data-edu-stroke d="M438,26 C452,26 448,48 460,54 C448,60 452,82 438,82" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
              <path data-edu-stroke d="M380,54 H420 M400,34 V74" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
            </g>

            {/* Top-center: Neural Mesh (y: 26..76) */}
            <g data-float-motif>
              <path data-edu-stroke d="M620,48 L690,26 L760,54 L830,30" stroke="#818CF8" strokeOpacity="0.72" strokeWidth="1.6" />
              <path data-edu-stroke d="M690,26 L724,74 L760,54" stroke="#22D3EE" strokeOpacity="0.65" strokeWidth="1.5" />
              <circle data-edu-fill cx="620" cy="48" r="4.5" fill="#38BDF8" />
              <circle data-edu-fill cx="690" cy="26" r="5" fill="#A78BFA" />
              <circle data-edu-fill cx="760" cy="54" r="4.5" fill="#10B981" />
              <circle data-edu-fill cx="830" cy="30" r="4.5" fill="#FBBF24" />
            </g>

            {/* Top-right-center: CPU Microchip (y: 18..94) */}
            <g data-float-motif>
              <rect data-edu-fill x="984" y="30" width="52" height="52" rx="9" fill="#1E293B" stroke="#64748B" strokeWidth="1.75" />
              <rect data-edu-fill x="998" y="44" width="24" height="24" rx="4" fill="#0F172A" stroke="#10B981" strokeWidth="1.75" />
              <path data-edu-stroke d="M996,30 V18 M1010,30 V18 M1024,30 V18 M996,82 V94 M1010,82 V94 M1024,82 V94 M984,44 H972 M984,56 H972 M984,68 H972 M1036,44 H1048 M1036,56 H1048 M1036,68 H1048" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" />
            </g>

            {/* Bottom-left-center: Engineering Rocket (y: 678..778) */}
            <g data-float-motif>
              <path data-edu-stroke d="M342,724 C342,692 362,676 362,676 C362,676 382,692 382,724 L372,744 H352 Z" fill="#1E293B" stroke="#E2E8F0" strokeWidth="1.75" strokeLinejoin="round" />
              <path data-edu-stroke d="M342,724 L328,746 L350,736 M382,724 L396,746 L374,736" stroke="#EF4444" strokeWidth="2" strokeLinejoin="round" />
              <circle data-edu-fill cx="362" cy="708" r="7" fill="#38BDF8" stroke="#E2E8F0" strokeWidth="1.5" />
              <path data-rocket-flame data-edu-fill d="M354,746 L362,774 L370,746 Z" fill="#F59E0B" />
            </g>

            {/* Bottom-center: Interlocking Mechanical Gears (y: 696..768) */}
            <g data-float-motif>
              <g data-gear-a>
                <circle data-edu-fill cx="690" cy="732" r="24" fill="#1E293B" stroke="#FBBF24" strokeWidth="2.2" />
                <path data-edu-stroke d="M690,700 V708 M690,756 V764 M658,732 H666 M714,732 H722 M667,709 L673,715 M707,749 L713,755 M667,755 L673,749 M707,715 L713,709" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
                <circle data-edu-fill cx="690" cy="732" r="8" fill="#0D1B2A" stroke="#FBBF24" strokeWidth="2" />
              </g>
              <g data-gear-b>
                <circle data-edu-fill cx="744" cy="742" r="18" fill="#1E293B" stroke="#10B981" strokeWidth="2.2" />
                <path data-edu-stroke d="M744,718 V724 M744,760 V766 M720,742 H726 M762,742 H768 M727,725 L732,730 M756,754 L761,759 M727,759 L732,754 M756,730 L761,725" stroke="#10B981" strokeWidth="3.5" strokeLinecap="round" />
                <circle data-edu-fill cx="744" cy="742" r="6" fill="#0D1B2A" stroke="#10B981" strokeWidth="1.8" />
              </g>
            </g>

            {/* Bottom-right-center: Data Analytics XY Chart (y: 686..760) */}
            <g data-float-motif>
              <path data-edu-stroke d="M978,686 V758 H1070" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <g data-edu-fill><rect data-chart-bar x="990" y="728" width="12" height="28" rx="3" fill="#38BDF8" /></g>
              <g data-edu-fill><rect data-chart-bar x="1010" y="714" width="12" height="42" rx="3" fill="#10B981" /></g>
              <g data-edu-fill><rect data-chart-bar x="1030" y="722" width="12" height="34" rx="3" fill="#FBBF24" /></g>
              <g data-edu-fill><rect data-chart-bar x="1050" y="700" width="12" height="56" rx="3" fill="#FB7185" /></g>
              <path data-edu-stroke d="M992,718 L1016,702 L1036,710 L1060,686 M1050,686 H1060 V696" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>

          {/* ── ALTERNATE FAR ── */}
          <g data-alt-group>
            {/* Top-left-center: Film Clapperboard (y: 26..86) */}
            <g data-float-motif>
              <rect data-alt-fill x="348" y="40" width="76" height="46" rx="5" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.75" />
              <path data-alt-stroke d="M358,56 H414 M358,70 H398" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
              <g data-clapper-arm>
                <rect data-alt-fill x="348" y="26" width="76" height="14" rx="3" fill="#0F172A" stroke="#FBBF24" strokeWidth="1.6" />
                <path data-alt-stroke d="M360,26 L352,40 M378,26 L370,40 M396,26 L388,40 M414,26 L406,40" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
              </g>
            </g>

            {/* Top-center: Animated Equalizer Sound Spectrum (y: 20..70) */}
            <g data-float-motif>
              <rect data-eq-bar data-alt-fill x="676" y="36" width="7" height="32" rx="3.5" fill="#FBBF24" />
              <rect data-eq-bar data-alt-fill x="692" y="22" width="7" height="46" rx="3.5" fill="#FB7185" />
              <rect data-eq-bar data-alt-fill x="708" y="30" width="7" height="38" rx="3.5" fill="#38BDF8" />
              <rect data-eq-bar data-alt-fill x="724" y="18" width="7" height="50" rx="3.5" fill="#10B981" />
              <rect data-eq-bar data-alt-fill x="740" y="32" width="7" height="36" rx="3.5" fill="#A78BFA" />
              <rect data-eq-bar data-alt-fill x="756" y="26" width="7" height="42" rx="3.5" fill="#F97316" />
            </g>

            {/* Top-right-center: Archery Target + Piercing Arrow (y: 16..88) */}
            <g data-float-motif>
              <g data-target-board>
                <circle data-alt-fill cx="1014" cy="56" r="29" fill="#0F172A" stroke="#F8FAFC" strokeOpacity="0.84" strokeWidth="1.75" />
                <circle data-alt-fill cx="1014" cy="56" r="19" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
                <circle data-alt-fill cx="1014" cy="56" r="9.5" fill="#EF4444" />
                <circle data-alt-fill cx="1014" cy="56" r="3.5" fill="#FACC15" />
              </g>
              <circle data-target-impact cx="1014" cy="56" r="22" stroke="#FDE68A" strokeWidth="2.5" opacity="0" />
              <g data-archery-arrow>
                <path d="M1014,56 L1068,16" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
                <path d="M1014,56 L1022,47 M1014,56 L1025,55" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M1056,25 L1054,15 M1056,25 L1066,27 M1064,19 L1062,9 M1064,19 L1074,21" stroke="#FB7185" strokeWidth="2" strokeLinecap="round" />
              </g>
            </g>

            {/* Bottom-left-center: Diagonal Acoustic Guitar + 4 Animated Vibrating Strings (strictly below y: 680) */}
            <g data-float-motif>
              <g transform="rotate(-48 378 730)">
                <rect data-alt-fill x="370" y="672" width="16" height="14" rx="3" fill="#78350F" stroke="#F59E0B" strokeWidth="1.5" />
                <path data-alt-stroke d="M366,676 H370 M366,682 H370 M386,676 H390 M386,682 H390" stroke="#FDE68A" strokeWidth="1.5" strokeLinecap="round" />
                <rect data-alt-fill x="372" y="686" width="12" height="32" fill="#452715" stroke="#D97706" strokeWidth="1.4" />
                <path data-alt-stroke d="M370,718 C352,718 346,736 356,746 C342,760 350,784 378,784 C406,784 414,760 400,746 C410,736 404,718 386,718 Z" fill="#6D3819" fillOpacity="0.92" stroke="#F59E0B" strokeWidth="1.8" />
                <circle data-alt-fill cx="378" cy="748" r="9.5" fill="#0F172A" stroke="#FDE68A" strokeWidth="1.5" />
                <path data-alt-stroke d="M367,770 H389" stroke="#FDE68A" strokeWidth="2.5" strokeLinecap="round" />
                <path data-guitar-string data-alt-stroke d="M374,688 V770" stroke="#FDE68A" strokeWidth="1" />
                <path data-guitar-string data-alt-stroke d="M377,688 V770" stroke="#E2E8F0" strokeWidth="1" />
                <path data-guitar-string data-alt-stroke d="M379,688 V770" stroke="#FDE68A" strokeWidth="1" />
                <path data-guitar-string data-alt-stroke d="M382,688 V770" stroke="#E2E8F0" strokeWidth="1" />
              </g>
            </g>

            {/* Bottom-center: Theatre Drama & Comedy Masks (y: 696..760) */}
            <g data-float-motif>
              <path data-alt-stroke d="M674,700 Q696,694 716,704 V728 C716,748 696,758 692,758 C688,758 670,746 674,726 Z" fill="#1E293B" stroke="#FBBF24" strokeWidth="2" strokeLinejoin="round" />
              <path data-alt-stroke d="M684,720 Q688,715 692,720 M699,722 Q703,717 707,722" stroke="#FBBF24" strokeWidth="2" strokeLinecap="round" />
              <path data-alt-stroke d="M684,736 Q694,746 705,738" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />

              <path data-alt-stroke d="M726,700 Q748,694 768,704 L766,730 C762,750 744,760 740,760 C736,760 720,748 722,728 Z" fill="#172554" stroke="#38BDF8" strokeWidth="2" strokeLinejoin="round" />
              <path data-alt-stroke d="M733,720 L740,723 M751,723 L758,720" stroke="#38BDF8" strokeWidth="2" strokeLinecap="round" />
              <path data-alt-stroke d="M734,742 Q744,734 754,744" stroke="#FB7185" strokeWidth="2.2" strokeLinecap="round" />
            </g>

            {/* Bottom-right-center: Real Camera Clicking (y: 678..770) */}
            <g data-float-motif>
              <rect data-cam-shutter data-alt-fill x="984" y="688" width="16" height="6" rx="2" fill="#EF4444" />
              <path data-alt-stroke d="M1006,694 L1014,680 H1046 L1054,694" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.75" strokeLinejoin="round" />
              <rect data-alt-fill x="970" y="694" width="118" height="76" rx="12" fill="#1E293B" stroke="#CBD5E1" strokeWidth="1.8" />
              <rect data-alt-fill x="1060" y="704" width="16" height="9" rx="2" fill="#FEF08A" />
              <g data-cam-flash opacity="0">
                <path d="M1068,696 V678 M1082,708 H1100 M1078,698 L1092,684 M1058,698 L1044,684" stroke="#FEF08A" strokeWidth="2.2" strokeLinecap="round" />
              </g>
              <circle data-alt-fill cx="1029" cy="732" r="23" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
              <circle data-cam-iris data-alt-fill cx="1029" cy="732" r="11.5" fill="#2DD4BF" fillOpacity="0.45" stroke="#2DD4BF" strokeWidth="1.75" />
            </g>
          </g>
        </g>

        {/* NEAR PARALLAX LAYER (Left x:48..296 & Right x:1144..1396) */}
        <g data-parallax-near>
          {/* ── EDUCATION NEAR ── */}
          <g data-edu-group>
            {/* Coding Terminal (Top-Left) */}
            <g data-float-motif>
              <rect data-edu-fill x="52" y="62" width="220" height="144" rx="14" fill="#132238" fillOpacity="0.86" stroke="#415A77" strokeWidth="1.75" />
              <path data-edu-stroke d="M52,96 H272" stroke="#415A77" strokeWidth="1.5" />
              <circle data-edu-fill cx="74" cy="79" r="4.5" fill="#EF4444" />
              <circle data-edu-fill cx="90" cy="79" r="4.5" fill="#F59E0B" />
              <circle data-edu-fill cx="106" cy="79" r="4.5" fill="#22C55E" />
              <path data-edu-stroke d="M118,130 L92,152 L118,174" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path data-edu-stroke d="M164,122 L142,182" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
              <path data-edu-stroke d="M184,130 L210,152 L184,174" stroke="#38BDF8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path data-edu-stroke data-code-cursor d="M228,132 V170" stroke="#22C55E" strokeWidth="3.5" strokeLinecap="round" />
            </g>

            {/* Stacked Database Cylinders (Mid-Left) */}
            <g data-float-motif>
              <ellipse data-edu-fill cx="138" cy="318" rx="60" ry="15" fill="#132238" stroke="#2DD4BF" strokeWidth="1.8" />
              <path data-edu-stroke d="M78,318 V410 A60,15 0 0,0 198,410 V318" stroke="#3B82F6" strokeWidth="1.8" />
              <path data-edu-stroke d="M78,348 A60,15 0 0,0 198,348" stroke="#2DD4BF" strokeWidth="1.6" />
              <path data-edu-stroke d="M78,380 A60,15 0 0,0 198,380" stroke="#818CF8" strokeWidth="1.6" />
              <circle data-edu-fill cx="176" cy="340" r="4" fill="#F59E0B" />
              <circle data-edu-fill cx="176" cy="372" r="4" fill="#10B981" />
            </g>

            {/* Mathematics: Sigma ∑, Pi π, Parabola + Animated Dot Tracer (Bottom-Left) */}
            <g data-float-motif>
              <path data-edu-stroke d="M164,650 V512 M150,636 H286" stroke="#60A5FA" strokeWidth="1.6" strokeLinecap="round" />
              <path id="math-parabola" data-edu-stroke d="M170,624 Q224,514 278,566" stroke="#FB7185" strokeWidth="2.5" strokeLinecap="round" />
              <circle data-math-tracer data-edu-fill cx="170" cy="624" r="5.5" fill="#34D399" stroke="#0D1B2A" strokeWidth="1.5" />
              <path data-edu-stroke d="M128,526 H70 L106,572 L70,618 H128" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              <path data-edu-stroke d="M70,650 H130 M88,650 V690 M112,650 V690" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" />
            </g>

            {/* Cool Robot Emoji Head (no arms/legs, ear sensors, visor eyes, LED smile, Top-Right) */}
            <g data-float-motif>
              <circle data-ai-signal cx="1272" cy="74" r="9.5" stroke="#10B981" strokeWidth="2" />
              <path data-edu-stroke d="M1272,110 V84" stroke="#94A3B8" strokeWidth="2.6" strokeLinecap="round" />
              <circle data-edu-fill cx="1272" cy="74" r="8" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.25" />
              {/* Flush Side Ear Sensors */}
              <rect data-edu-fill x="1186" y="146" width="12" height="34" rx="6" fill="#F59E0B" />
              <rect data-edu-fill x="1346" y="146" width="12" height="34" rx="6" fill="#F59E0B" />
              {/* Squircle Robot Head */}
              <rect data-edu-fill x="1198" y="110" width="148" height="106" rx="24" fill="#1E293B" stroke="#CBD5E1" strokeWidth="2" />
              {/* Dark Glossy OLED Visor */}
              <rect data-edu-fill x="1216" y="130" width="112" height="42" rx="14" fill="#0B1424" stroke="#38BDF8" strokeWidth="1.75" />
              <g data-ai-eye>
                <circle data-edu-fill cx="1246" cy="151" r="9.5" fill="#22D3EE" />
                <circle cx="1249" cy="147" r="3" fill="#E0F2FE" />
              </g>
              <g data-ai-eye>
                <circle data-edu-fill cx="1298" cy="151" r="9.5" fill="#22D3EE" />
                <circle cx="1301" cy="147" r="3" fill="#E0F2FE" />
              </g>
              {/* Robot Emoji LED Grille Mouth */}
              <rect data-edu-fill x="1234" y="184" width="76" height="18" rx="9" fill="#0F172A" stroke="#818CF8" strokeWidth="1.5" />
              <path data-ai-led data-edu-stroke d="M1252,186 V200 M1265,186 V200 M1278,186 V200 M1291,186 V200" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
            </g>

            {/* Physics Atom with Orbiting Electrons (Mid-Right) */}
            <g data-float-motif>
              <g transform="rotate(32 1276 376)">
                <path id="atom-orbit-1" data-edu-stroke d="M1202,376 A74,26 0 1,0 1350,376 A74,26 0 1,0 1202,376 Z" stroke="#38BDF8" strokeWidth="2" />
                <circle data-atom-electron data-edu-fill cx="1350" cy="376" r="5" fill="#38BDF8" />
              </g>
              <g transform="rotate(-32 1276 376)">
                <path id="atom-orbit-2" data-edu-stroke d="M1202,376 A74,26 0 1,0 1350,376 A74,26 0 1,0 1202,376 Z" stroke="#A78BFA" strokeWidth="2" />
                <circle data-atom-electron data-edu-fill cx="1202" cy="376" r="5" fill="#A78BFA" />
              </g>
              <g>
                <path id="atom-orbit-3" data-edu-stroke d="M1250,376 A26,70 0 1,0 1302,376 A26,70 0 1,0 1250,376 Z" stroke="#10B981" strokeWidth="2" />
                <circle data-atom-electron data-edu-fill cx="1276" cy="306" r="5" fill="#10B981" />
              </g>
              <circle data-edu-fill cx="1276" cy="376" r="10" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
            </g>

            {/* Cloud Computing & API Sync (Bottom-Right) */}
            <g data-float-motif>
              <path data-edu-stroke d="M1218,644 H1326 C1348,644 1360,628 1360,608 C1360,590 1346,576 1328,576 C1322,550 1296,534 1268,538 C1242,542 1226,562 1224,582 C1202,584 1188,600 1188,618 C1188,634 1200,644 1218,644 Z" fill="#132238" fillOpacity="0.9" stroke="#38BDF8" strokeWidth="2.2" strokeLinejoin="round" />
              <path data-cloud-up data-edu-stroke d="M1254,624 V582 M1244,592 L1254,582 L1264,592" stroke="#10B981" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              <path data-cloud-down data-edu-stroke d="M1292,582 V624 M1282,614 L1292,624 L1302,614" stroke="#FBBF24" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          </g>

          {/* ── ALTERNATE NEAR ── */}
          <g data-alt-group>
            {/* Multiple Music Notes Dancing to a 4/4 Rhythm across Golden Staff (Top-Left) */}
            <g data-float-motif>
              <path data-alt-stroke d="M52,96 H292 M52,120 H292 M52,144 H292" stroke="#64748B" strokeOpacity="0.55" strokeWidth="1.25" />
              <g data-music-beat>
                <path data-alt-stroke d="M94,154 V80 L152,68 V142" stroke="#FBBF24" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                <ellipse data-alt-fill cx="82" cy="154" rx="13" ry="9.5" fill="#FBBF24" />
                <ellipse data-alt-fill cx="140" cy="142" rx="13" ry="9.5" fill="#FB7185" />
              </g>
              <g data-music-beat>
                <path data-alt-stroke d="M198,132 V72 Q216,82 210,102" stroke="#38BDF8" strokeWidth="2.8" strokeLinecap="round" />
                <ellipse data-alt-fill cx="186" cy="132" rx="12" ry="9" fill="#38BDF8" />
              </g>
              <g data-music-beat>
                <path data-alt-stroke d="M246,152 V88 L286,76 V140 M246,98 L286,86" stroke="#10B981" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                <ellipse data-alt-fill cx="235" cy="152" rx="11.5" ry="8.5" fill="#10B981" />
                <ellipse data-alt-fill cx="275" cy="140" rx="11.5" ry="8.5" fill="#A78BFA" />
              </g>
            </g>

            {/* Dancer Figure: Aligned Anatomy, Opaque Dress Layered Over Legs, Attached Silk Ribbon (Mid-Left) */}
            <g data-float-motif>
              <g data-dancer-figure>
                <path data-alt-stroke d="M159,330 L145,378 L137,398" stroke="#FDE68A" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
                <path data-alt-stroke d="M163,330 Q190,338 222,312" stroke="#FDE68A" strokeWidth="3.4" strokeLinecap="round" />
                <ellipse data-alt-fill cx="134" cy="400" rx="5.5" ry="3" transform="rotate(-20 134 400)" fill="#FB7185" />
                <ellipse data-alt-fill cx="224" cy="310" rx="5.5" ry="3" transform="rotate(-32 224 310)" fill="#FB7185" />
                <path data-alt-stroke d="M160,268 V280" stroke="#FDE68A" strokeWidth="3.4" strokeLinecap="round" />
                <path data-alt-stroke d="M110,272 C130,286 148,286 160,282 C176,282 198,268 216,252" stroke="#FDE68A" strokeWidth="3.2" strokeLinecap="round" />
                <circle data-alt-fill cx="152" cy="248" r="5" fill="#78350F" stroke="#F59E0B" strokeWidth="1" />
                <circle data-alt-fill cx="160" cy="258" r="10.5" fill="#FDE68A" stroke="#F59E0B" strokeWidth="1.5" />
                <path data-alt-fill d="M151,280 H169 L166,306 H154 Z" fill="#E11D48" stroke="#FDA4AF" strokeWidth="1.5" strokeLinejoin="round" />
                <path data-alt-fill d="M154,306 L120,348 Q160,360 200,340 L166,306 Z" fill="#F43F5E" stroke="#FDA4AF" strokeWidth="1.75" strokeLinejoin="round" />
                <path data-dancer-ribbon data-alt-stroke d="M216,252 C242,238 264,262 274,292 C262,308 240,322 230,346" stroke="#FBBF24" strokeWidth="2.4" strokeLinecap="round" />
              </g>
            </g>

            {/* Pottery & Ceramic Amphora + Wheel (Bottom-Left) */}
            <g data-float-motif>
              <path data-alt-stroke d="M134,500 H202 L188,534 C236,564 240,634 202,680 H134 C96,634 100,564 148,534 Z" fill="#C25E3E" fillOpacity="0.88" stroke="#FDBA74" strokeWidth="2" strokeLinejoin="round" />
              <path data-alt-stroke d="M144,534 H192" stroke="#FDE68A" strokeWidth="2" />
              <path data-alt-stroke d="M112,604 Q140,586 168,604 T224,604" stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" />
              <ellipse data-pottery-wheel data-alt-fill cx="168" cy="700" rx="76" ry="11" fill="#475569" stroke="#94A3B8" strokeWidth="1.75" />
            </g>

            {/* SWIMMING: Animated Freestyle Swimmer + Aqua Pool Waves (Top-Right) */}
            <g data-float-motif>
              <path data-swim-wave data-alt-stroke d="M1146,162 Q1190,144 1235,162 T1325,162 T1396,162" stroke="#38BDF8" strokeWidth="2.6" strokeLinecap="round" />
              <path data-swim-wave data-alt-stroke d="M1160,186 Q1204,168 1249,186 T1339,186 T1400,186" stroke="#0EA5E9" strokeWidth="2.2" strokeLinecap="round" />
              <path data-swim-wave data-alt-stroke d="M1174,208 Q1218,192 1262,208 T1350,208" stroke="#7DD3FC" strokeOpacity="0.72" strokeWidth="1.75" strokeLinecap="round" />

              <g data-swimmer-body>
                <circle data-alt-fill cx="1308" cy="128" r="13" fill="#FBBF24" stroke="#FEF3C7" strokeWidth="1.5" />
                <path data-alt-stroke d="M1208,148 C1238,136 1270,132 1290,138" stroke="#F8FAFC" strokeWidth="5.5" strokeLinecap="round" />
                <path data-swimmer-arm data-alt-stroke d="M1264,138 C1282,100 1318,92 1340,114" stroke="#FDE68A" strokeWidth="4.2" strokeLinecap="round" />
              </g>
            </g>

            {/* SPORTS: Animated Bouncing Basketball along Trajectory Arc (Mid-Right) */}
            <g data-float-motif>
              <path id="sports-trajectory" data-alt-stroke d="M1170,424 Q1278,284 1384,368" stroke="#7DD3FC" strokeOpacity="0.6" strokeWidth="2" strokeDasharray="6 6" />
              <g data-sports-ball>
                <circle data-alt-fill cx="1170" cy="424" r="32" fill="#EA580C" stroke="#FED7AA" strokeWidth="2" />
                <path data-alt-stroke d="M1170,392 V456 M1138,424 H1202 M1147,401 Q1170,424 1147,447 M1193,401 Q1170,424 1193,447" stroke="#1E293B" strokeWidth="2" />
              </g>
            </g>

            {/* REAL-TIME PAINTING EASEL: Live Animated Paintbrush Draws Mountains, River & Sun (Bottom-Right) */}
            <g data-float-motif>
              <path data-alt-stroke d="M1214,662 L1198,698 M1318,662 L1334,698 M1266,512 V528" stroke="#D97706" strokeWidth="3.5" strokeLinecap="round" />
              <rect data-alt-fill x="1186" y="528" width="160" height="134" rx="10" fill="#132238" stroke="#D97706" strokeWidth="2.5" />
              <path data-paint-mountain-fill d="M1198,642 L1242,580 L1278,622 L1304,594 L1334,642 Z" fill="#0F766E" opacity="0.6" />
              <path id="paint-mountain-path" data-alt-stroke d="M1198,642 L1242,580 L1278,622 L1304,594 L1334,642" stroke="#2DD4BF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <path id="paint-river-path" data-alt-stroke d="M1200,648 Q1254,636 1332,648" stroke="#38BDF8" strokeWidth="2.4" strokeLinecap="round" />
              <circle data-paint-sun data-alt-fill cx="1306" cy="564" r="14" fill="#FACC15" />
              <path data-alt-stroke d="M1176,662 H1356" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
              <g transform="translate(1248, 616)">
                <g data-paint-brush>
                  <path d="M0,0 L8,-10 L14,-4 L4,4 Z" fill="#FB7185" />
                  <path d="M10,-8 L30,-28" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </svg>
      )}

      {/* Soft Dark Contrast Vignette Strictly Behind Center Text */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_78%_34%_at_50%_50%,rgba(13,27,42,0.92)_0%,rgba(13,27,42,0.68)_60%,transparent_100%)] lg:bg-[radial-gradient(ellipse_48%_56%_at_50%_50%,rgba(13,27,42,0.94)_0%,rgba(13,27,42,0.74)_56%,transparent_100%)]"
      />

      {/* Simple Centered Text Stage — Responsive top/bottom breathing room on mobile & wide safe perimeter on desktop */}
      <div
        ref={contentRef}
        className="relative z-10 mx-auto flex w-full max-w-xl flex-col items-center justify-center px-5 py-32 text-center sm:px-6 sm:py-40 lg:py-8"
      >
        <h1
          id="home-hero-title"
          style={{ textWrap: "wrap" }}
          className="max-w-[20ch] font-display text-[clamp(1.95rem,3.3vw,2.9rem)] font-semibold leading-[1.03] tracking-[-0.03em] text-paper"
        >
          <span ref={lineStaticRef} className="block">
            Learn a practical skill.
          </span>
          <span ref={lineDynamicRef} className="mt-1.5 block text-ink-200">
            {active.headlineDynamic}
          </span>
        </h1>

        <p
          ref={subcopyRef}
          data-hero-reveal
          className="mt-4 max-w-[50ch] text-sm leading-relaxed text-ink-200 sm:text-[15px]"
        >
          {active.subcopy}
        </p>

        <div
          data-hero-reveal
          className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-3"
        >
          <Link
            ref={ctaRef}
            href={active.href}
            className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-brand-700 px-7 text-sm font-semibold text-white transition-colors duration-150 hover:bg-brand-800 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950"
          >
            <span>{active.ctaLabel}</span>
            <ArrowForward fontSize="small" aria-hidden />
          </Link>

          <Link
            href="/resources"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-200 underline decoration-ink-400 underline-offset-4 transition-colors duration-150 hover:text-paper hover:decoration-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950"
          >
            Read free notes
          </Link>

          <Link
            href="/mentor"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink-300 transition-colors duration-150 hover:text-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950"
          >
            Become a mentor &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
