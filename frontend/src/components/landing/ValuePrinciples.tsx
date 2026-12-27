const COMMITMENTS = [
  {
    title: "Projects, not passive notes",
    body: "Every course ends with work you made, explained, and improved after review.",
  },
  {
    title: "Mentors who still practise",
    body: "Sessions are led by people working in the field, not a script read at a distance.",
  },
  {
    title: "Both tracks, equal care",
    body: "Technology and the arts get the same planning, feedback, and project standard.",
  },
  {
    title: "Notes stay open",
    body: "Structured resources remove the first barrier to trying a new field. No account needed.",
  },
];

export default function ValuePrinciples() {
  return (
    <section aria-labelledby="values-heading" className="home-section home-section--roomy bg-paper">
      <div className="home-shell">
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-start">
          <div>
            <h2
              id="values-heading"
              className="font-display text-section font-semibold leading-[1.05] tracking-tight text-ink-900"
            >
              What every course includes.
            </h2>
            <p className="mt-4 max-w-[42ch] text-sm leading-relaxed text-ink-2 sm:text-base">
              Four commitments hold whether the subject is code, classical dance, or anything between.
            </p>
          </div>

          <dl className="border-t border-rule">
            {COMMITMENTS.map(({ title, body }, index) => (
              <div
                key={title}
                className="grid gap-2 border-b border-rule py-5 transition-colors hover:bg-paper-2/50 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] sm:gap-8 sm:px-3"
              >
                <dt className="flex items-baseline gap-3 font-display text-lg font-semibold leading-snug text-ink-900">
                  <span className="font-mono text-xs font-medium text-brand-700">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span>{title}</span>
                </dt>
                <dd className="text-sm leading-relaxed text-ink-2">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
