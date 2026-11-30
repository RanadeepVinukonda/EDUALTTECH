"use client";

import { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/cn";

function hasPrefix(className: string | undefined, prefix: string): boolean {
  if (!className) return false;
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escaped}`).test(className);
}

const OPTIMIZABLE_HOSTS = [
  "supabase.co",
  "images.pexels.com",
  "images.unsplash.com",
  "amazonaws.com",
  "googleusercontent.com",
];

function isOptimizable(src: string): boolean {
  if (src.startsWith("/")) return true;
  try {
    const url = new URL(src);
    return OPTIMIZABLE_HOSTS.some((host) => url.hostname.endsWith(host));
  } catch {
    return false;
  }
}

export default function CoverImage({
  src,
  alt = "",
  fallback,
  className,
}: {
  src: string | null;
  alt?: string;
  fallback: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  const fill = hasPrefix(className, "h-") || hasPrefix(className, "w-") || hasPrefix(className, "aspect-") ? "" : "h-full w-full";
  const objectFit = hasPrefix(className, "object-") ? "" : "object-cover";

  if (!src || failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center overflow-hidden bg-brand-50 p-4 text-center text-sm font-semibold text-brand-700",
          fill,
          className,
        )}
      >
        {fallback}
      </div>
    );
  }

  const optimizable = isOptimizable(src);
  const isSvg = src.toLowerCase().endsWith(".svg") || src.startsWith("data:image/svg");

  return (
    <div className={cn("relative overflow-hidden", fill, className)}>
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(min-width: 1280px) 384px, (min-width: 768px) 50vw, 100vw"
        loading="lazy"
        unoptimized={!optimizable || isSvg}
        onError={() => setFailed(true)}
        className={cn(objectFit, "transition-transform duration-500 ease-out group-hover:scale-105")}
      />
    </div>
  );
}
