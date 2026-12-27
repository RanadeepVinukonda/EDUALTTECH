import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";

const STAGES = [
  {
    title: "Find",
    detail: "Read the roadmap, mentor, meetings, and price before you commit.",
  },
  {
    title: "Learn",
    detail: "Join live sessions and ask questions while you work.",
  },
  {
    title: "Build",
    detail: "Submit projects and assignments you can talk about.",
  },
  {
    title: "Carry",
    detail: "Leave with completed work and a verified certificate.",
  },
];

const START_LINKS = [
  { label: "Explore courses", detail: "Find a live cohort", href: "/courses" },
  { label: "Free resources", detail: "Read without signing in", href: "/resources" },
  { label: "Apply to mentor", detail: "Teach what you practise", href: "/mentor" },
];

export default function Pathway() {
  return (
    <section aria-labelledby="pathway-heading" className="bg-paper">
      <div className="home-shell home-section">
        <div className="flex flex-col gap-5 border-b border-rule pb-8 md:flex-row md:items-end md:justify-between">
          <h2
            id="pathway-heading"
            className="font-display text-section font-semibold leading-[1.05] tracking-tight text-ink-900"
          >
            How a course unfolds.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-ink-2 sm:text-base">
            From reading the roadmap to leaving with finished work.
          </p>
        </div>

        <ol className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
          {STAGES.map(({ title, detail }, index) => (
            <li key={title} className="border-t border-rule pt-5">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-xs font-medium text-brand-700">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="font-display text-lg font-semibold leading-snug text-ink-900">{title}</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">{detail}</p>
            </li>
          ))}
        </ol>
      </div>

      <div className="home-closing border-t border-white/15">
        <div className="home-shell grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-14">
          <div>
            <h3 className="font-display text-2xl font-semibold leading-snug sm:text-3xl">
              Pick the door that fits.
            </h3>
            <p className="mt-3 max-w-[44ch] text-sm leading-relaxed text-ink-100">
              Courses, free notes, and mentoring all lead into the same practical way of learning.
            </p>
          </div>

          <ul className="border-t border-white/15">
            {START_LINKS.map(({ label, detail, href }) => (
              <li key={label}>
                <Link
                  href={href}
                  className="group flex items-center justify-between gap-4 border-b border-white/15 px-2 py-4 transition-colors hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
                >
                  <span className="text-sm font-semibold text-paper transition-colors group-hover:text-brand-200">
                    {label}
                    <span className="mt-0.5 block text-xs font-normal text-ink-100/80">{detail}</span>
                  </span>
                  <ArrowForward
                    fontSize="small"
                    aria-hidden
                    className="shrink-0 text-brand-200 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-paper"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
