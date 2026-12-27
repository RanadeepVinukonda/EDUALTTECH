"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ensureGsapRuntime, observeSectionVisibility } from "@/lib/gsapRuntime";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface MarqueePartner {
  src: string;
  name: string;
}

export default function PartnerMarqueeTrack({ partners }: { partners: MarqueePartner[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useIsomorphicLayoutEffect(() => {
    const wrap = wrapRef.current;
    const track = trackRef.current;
    if (!wrap || !track) return;

    ensureGsapRuntime();

    const ctx = gsap.context(() => {
      const tween = gsap.to(track, {
        xPercent: -50,
        duration: 30,
        ease: "none",
        repeat: -1,
        force3D: true,
        paused: true,
      });

      tweenRef.current = tween;

      const stopObserving = observeSectionVisibility(wrap, (visible) => {
        if (visible) {
          tween.resume();
        } else {
          tween.pause();
        }
      });

      return () => {
        stopObserving();
        tween.kill();
        tweenRef.current = null;
      };
    }, wrapRef);

    return () => {
      ctx.revert();
    };
  }, [partners.length]);

  const handleSpeed = (targetScale: number) => {
    const tween = tweenRef.current;
    if (!tween) return;
    gsap.to(tween, { timeScale: targetScale, duration: 0.45, ease: "power2.out", overwrite: true });
  };

  return (
    <div
      ref={wrapRef}
      onMouseEnter={() => handleSpeed(0.22)}
      onMouseLeave={() => handleSpeed(1)}
      onFocus={() => handleSpeed(0.22)}
      onBlur={() => handleSpeed(1)}
      className="relative overflow-hidden py-3"
      style={{
        WebkitMaskImage: "linear-gradient(90deg, transparent 0%, #000 8%, #000 92%, transparent 100%)",
        maskImage: "linear-gradient(90deg, transparent 0%, #000 8%, #000 92%, transparent 100%)",
      }}
    >
      <div ref={trackRef} className="flex w-max items-center will-change-transform">
        {[0, 1].map((pass) => (
          <ul
            key={pass}
            aria-hidden={pass === 1 || undefined}
            className="flex shrink-0 list-none items-center gap-12 pr-12 sm:gap-20 sm:pr-20"
          >
            {partners.map((p, idx) => (
              <li
                key={`${pass}-${p.name}-${idx}`}
                className="group/logo flex h-20 shrink-0 items-center justify-center sm:h-24"
              >
                <Image
                  src={p.src}
                  alt={pass === 0 ? p.name : ""}
                  width={220}
                  height={96}
                  unoptimized={p.src.startsWith("http")}
                  loading="lazy"
                  className="h-16 w-auto max-w-[190px] object-contain opacity-95 transition-[opacity,transform] duration-300 group-hover/logo:scale-105 group-hover/logo:opacity-100 sm:h-20 sm:max-w-[230px]"
                />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
