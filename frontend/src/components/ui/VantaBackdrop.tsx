"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface VantaEffectInstance {
  destroy: () => void;
}

/**
 * Client-only Vanta.js NET WebGL backdrop tuned to the Oxford Navy & Steel Blue palette.
 * Skips WebGL initialization under `prefers-reduced-motion: reduce` and falls back silently
 * if a device/browser disables WebGL.
 */
export default function VantaBackdrop({
  color = 0x778da9,
  backgroundColor = 0x0d1b2a,
  points = 9,
  maxDistance = 21,
  spacing = 18,
}: {
  color?: number;
  backgroundColor?: number;
  points?: number;
  maxDistance?: number;
  spacing?: number;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motionQuery.matches) return;

    let effect: VantaEffectInstance | null = null;
    let cancelled = false;

    void (async () => {
      try {
        const mod = await import("vanta/dist/vanta.net.min");
        if (cancelled || !containerRef.current) return;
        effect = mod.default({
          el: containerRef.current,
          THREE,
          mouseControls: true,
          touchControls: false,
          gyroControls: false,
          minHeight: 200,
          minWidth: 200,
          scale: 1,
          scaleMobile: 1,
          color,
          backgroundColor,
          points,
          maxDistance,
          spacing,
        });
      } catch {
        // Fallback silently to the CSS gradient backdrop when WebGL is unavailable.
      }
    })();

    const handleMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches && effect) {
        effect.destroy();
        effect = null;
      }
    };
    motionQuery.addEventListener("change", handleMotionChange);

    return () => {
      cancelled = true;
      motionQuery.removeEventListener("change", handleMotionChange);
      if (effect) {
        effect.destroy();
        effect = null;
      }
    };
  }, [color, backgroundColor, points, maxDistance, spacing]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 18% 20%, rgba(65, 90, 119, 0.28), transparent 52%), radial-gradient(circle at 82% 78%, rgba(119, 141, 169, 0.18), transparent 55%)",
        }}
      />
      <div ref={containerRef} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-b from-ink-900/45 via-ink-900/35 to-ink-900/75" />
    </div>
  );
}
