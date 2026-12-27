import { cn } from "@/lib/cn";

export default function Spinner({
  label = "Loading…",
  compact = false,
  className,
}: {
  label?: string;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center text-center",
        compact ? "gap-3 py-8" : "min-h-[62vh] gap-7 py-12",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <div
        className={cn("edu-diamond-loader shrink-0", compact && "edu-diamond-loader--compact")}
        aria-hidden="true"
      >
        <div className="edu-diamond-square" />
        <div className="edu-diamond-square" />
        <div className="edu-diamond-square" />
        <div className="edu-diamond-square" />
        <div className="edu-diamond-square" />
        <div className="edu-diamond-square" />
        <div className="edu-diamond-square" />
      </div>
      {label ? (
        <span className="font-mono text-xs font-medium tracking-tight text-muted">{label}</span>
      ) : (
        <span className="sr-only">Loading</span>
      )}
    </div>
  );
}
