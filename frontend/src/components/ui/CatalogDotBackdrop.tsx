"use client";

import { useEffect, useState } from "react";
import DotGrid from "@/components/react-bits/DotGrid";

/**
 * Interactive @react-bits DotGrid backdrop tailored to catalog/library headers.
 * Pauses animation automatically when `prefers-reduced-motion: reduce` is enabled.
 */
export default function CatalogDotBackdrop({
  baseColor = "#778da9",
  activeColor = "#038c3e",
}: {
  baseColor?: string;
  activeColor?: string;
}) {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const listener = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  if (reduced) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          backgroundImage: `radial-gradient(circle, ${baseColor}55 1px, transparent 1px)`,
          backgroundSize: "24px 24px",
        }}
      />
    );
  }

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <DotGrid
        dotSize={3}
        gap={24}
        baseColor={baseColor}
        activeColor={activeColor}
        proximity={120}
        strength={0.65}
        opacity={0.42}
        fade={0.35}
        intro={false}
        clickShock={false}
      />
    </div>
  );
}
