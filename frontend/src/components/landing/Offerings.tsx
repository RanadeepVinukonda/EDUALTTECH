import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import Palette from "@mui/icons-material/Palette";
import Terminal from "@mui/icons-material/Terminal";
import SpotlightCard from "@/components/react-bits/SpotlightCard";

const TRACKS = [
  {
    id: "education",
    label: "Technology & Engineering",
    title: "AI, software, and entrepreneurship",
    description:
      "Project-led courses with a published roadmap, live meetings, mentor review, and a finished piece of work.",
    subjects: "Applied AI & ML · Software engineering · Tech entrepreneurship",
    href: "/courses?type=EDUCATION",
    action: "Browse technology",
    tone: "dark" as const,
  },
  {
    id: "alternate",
    label: "Creative & Performing Arts",
    title: "Music, dance, and visual arts",
    description:
      "Practitioner-led classes that treat creative work as seriously as technical work, with feedback on your own voice.",
    subjects: "Carnatic & Western music · Classical dance · Creative production",
    href: "/courses?type=ALTERNATIVE_EDUCATION",
    action: "Browse creative arts",
    tone: "light" as const,
  },
];

export default function Offerings() {
  return (
    <section className="home-section bg-paper">
      <div className="home-shell">
        <div className="flex flex-col gap-5 border-b border-rule pb-8 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-section font-semibold leading-[1.05] tracking-tight text-ink-900">
            Choose a track.
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-ink-2 sm:text-base">
            Both are mentor-led, project-based, and open to beginners.
          </p>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {TRACKS.map(({ id, label, title, description, subjects, href, action, tone }) => {
            const isDark = tone === "dark";
            const Icon = isDark ? Terminal : Palette;

            return (
              <Link
                key={id}
                href={href}
                className={`group block rounded-3xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
                  isDark ? "focus-visible:ring-brand-400" : "focus-visible:ring-brand-600"
                }`}
              >
                <SpotlightCard
                  theme={isDark ? "dark" : "light"}
                  spotlightColor={isDark ? "rgba(119, 141, 169, 0.28)" : "rgba(180, 83, 9, 0.16)"}
                  intensity={isDark ? 0.22 : 0.16}
                  borderGlow={0.7}
                  className="flex h-full min-h-[21rem] flex-col justify-between p-8 sm:p-10"
                  style={
                    {
                      "--spotlight-card-surface": isDark ? "var(--color-ink-900)" : "var(--color-warm-50)",
                      "--spotlight-card-border": isDark ? "rgba(147, 174, 252, 0.2)" : "var(--color-rule)",
                      color: isDark ? "var(--color-paper)" : "var(--color-ink)",
                    } as React.CSSProperties
                  }
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={
                          isDark
                            ? "inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 text-xs font-semibold text-brand-200"
                            : "inline-flex items-center gap-2 rounded-full border border-warm-200 bg-warm-100/80 px-3 py-1 text-xs font-semibold text-warm-900"
                        }
                      >
                        <Icon sx={{ fontSize: 15 }} aria-hidden />
                        {label}
                      </span>
                    </div>

                    <h3 className="mt-6 max-w-[18ch] font-display text-2xl font-semibold leading-[1.08] tracking-tight sm:text-3xl">
                      {title}
                    </h3>
                    <p
                      className={
                        isDark
                          ? "mt-4 max-w-[46ch] text-sm leading-relaxed text-ink-100 sm:text-base"
                          : "mt-4 max-w-[46ch] text-sm leading-relaxed text-ink-2 sm:text-base"
                      }
                    >
                      {description}
                    </p>
                    <p
                      className={
                        isDark
                          ? "mt-5 text-sm font-medium text-brand-200"
                          : "mt-5 text-sm font-medium text-warm-700"
                      }
                    >
                      {subjects}
                    </p>
                  </div>

                  <span
                    className={
                      isDark
                        ? "mt-8 inline-flex items-center justify-between gap-2 border-t border-white/15 pt-6 text-sm font-semibold text-brand-100 transition-colors group-hover:text-paper"
                        : "mt-8 inline-flex items-center justify-between gap-2 border-t border-rule pt-6 text-sm font-semibold text-brand-700 transition-colors group-hover:text-brand-800"
                    }
                  >
                    <span>{action}</span>
                    <ArrowForward
                      fontSize="small"
                      aria-hidden
                      className="transition-transform duration-150 group-hover:translate-x-0.5"
                    />
                  </span>
                </SpotlightCard>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
