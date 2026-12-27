import BrandLogo from "@/components/brand/BrandLogo";

export default function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3 py-12"
      role="status"
      aria-live="polite"
    >
      <div className="inline-flex items-center gap-3">
        <BrandLogo className="shrink-0" />
        <span className="edu-loader-word font-display text-2xl font-bold tracking-tight" aria-hidden="true">
          EduAltTech
        </span>
      </div>
      <span className="font-mono text-xs font-medium text-muted">{label}</span>
    </div>
  );
}
