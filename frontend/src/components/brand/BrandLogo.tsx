import Image from "next/image";
import { cn } from "@/lib/cn";

export default function BrandLogo({
  onDark = false,
  withWordmark = false,
  wordmarkClassName,
  className,
}: {
  onDark?: boolean;
  withWordmark?: boolean;
  wordmarkClassName?: string;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center",
          onDark && "rounded-lg bg-white/95 p-1 shadow-sm",
        )}
      >
        <Image
          src="/media/brand/logo.png"
          alt="EduAltTech"
          width={32}
          height={32}
          priority
          className="h-7 w-auto sm:h-8"
        />
      </span>
      {withWordmark && (
        <span
          className={cn(
            "font-display font-extrabold tracking-tight",
            wordmarkClassName ?? "text-lg",
            onDark ? "text-paper" : "text-ink-900",
          )}
        >
          EduAltTech
        </span>
      )}
    </span>
  );
}
