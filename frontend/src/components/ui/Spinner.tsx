const MATRIX_CELLS = Array.from({ length: 15 }, (_, index) => {
  const row = Math.floor(index / 5);
  const col = index % 5;
  return { index, delayMs: (row + col) * 100 };
});

export default function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      className="flex flex-col items-center justify-center py-8"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-rule/80 bg-[#ffffff] px-7 py-5 shadow-elev1">
        <div className="edu-matrix-grid" aria-hidden="true">
          {MATRIX_CELLS.map((cell) => (
            <span
              key={cell.index}
              className="edu-matrix-cell"
              style={{ animationDelay: `${cell.delayMs}ms` }}
            />
          ))}
        </div>
        <span className="font-mono text-xs font-medium tracking-tight text-muted">{label}</span>
      </div>
    </div>
  );
}
