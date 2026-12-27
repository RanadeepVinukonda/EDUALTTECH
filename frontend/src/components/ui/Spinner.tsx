export default function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center gap-3.5 py-12 text-ink-2"
      role="status"
      aria-live="polite"
    >
      <span className="relative flex h-10 w-10 items-center justify-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full border-2 border-rule" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-brand-600 border-t-transparent motion-reduce:animate-none" />
        <span className="h-2 w-2 rounded-full bg-brand-600" />
      </span>
      <span className="text-sm font-medium text-muted">{label}</span>
    </div>
  );
}
