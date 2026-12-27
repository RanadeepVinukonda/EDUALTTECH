import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";

const ROUTES = [
  {
    title: "Learners",
    detail: "Find a course, join a live session, and build a project.",
    href: "/courses",
  },
  {
    title: "Mentors",
    detail: "Teach the craft you practise and guide real work.",
    href: "/mentor",
  },
  {
    title: "Schools",
    detail: "Bring a practical program into your classroom.",
    href: "/partners",
  },
];

export default function AudienceRouter() {
  return (
    <section aria-labelledby="routes-heading" className="home-section home-section--tight bg-paper">
      <div className="home-shell">
        <h2
          id="routes-heading"
          className="font-display text-xl font-semibold tracking-tight text-ink-900 sm:text-2xl"
        >
          Start where you are.
        </h2>

        <nav className="mt-6 grid sm:grid-cols-3" aria-label="Choose your path">
          {ROUTES.map(({ title, detail, href }, index) => (
            <Link
              key={title}
              href={href}
              className={`group flex flex-col justify-between border-t border-rule py-5 transition-colors hover:bg-paper-2/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 sm:px-5 sm:py-6 ${
                index === 0 ? "sm:pl-0" : "sm:border-l sm:border-rule"
              } ${index === ROUTES.length - 1 ? "sm:pr-0" : ""}`}
            >
              <div>
                <span className="flex items-center justify-between gap-2 font-display text-title font-semibold text-ink-900 decoration-brand-600 underline-offset-4 group-hover:underline">
                  {title}
                  <ArrowForward
                    fontSize="small"
                    aria-hidden
                    className="text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-700"
                  />
                </span>
                <span className="mt-1.5 block max-w-[34ch] text-sm leading-relaxed text-ink-2">{detail}</span>
              </div>
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
