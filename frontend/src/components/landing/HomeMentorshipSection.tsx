import Link from "next/link";
import SupervisorAccountOutlined from "@mui/icons-material/SupervisorAccountOutlined";
import EventAvailableOutlined from "@mui/icons-material/EventAvailableOutlined";
import ChatOutlined from "@mui/icons-material/ChatOutlined";
import ArrowForward from "@mui/icons-material/ArrowForward";

const BENEFITS = [
  {
    title: "Choose your practitioner mentor",
    body: "When a course has multiple mentors, pick the mentor whose background matches your goals right from the course page.",
    Icon: SupervisorAccountOutlined,
  },
  {
    title: "1-on-1 sessions & live countdowns",
    body: "Book dedicated doubt-clearing sessions and join live classes smoothly as soon as your mentor shares the room link.",
    Icon: EventAvailableOutlined,
  },
  {
    title: "Direct replies & announcements",
    body: "Stay connected inside private mentor chat threads and receive course-wide announcements directly on your dashboard.",
    Icon: ChatOutlined,
  },
];

/**
 * Home section 8: 1-on-1 Mentorship section before Footer.
 */
export default function HomeMentorshipSection() {
  return (
    <section
      id="mentorship"
      aria-labelledby="home-mentorship-heading"
      className="border-t border-rule bg-ink-950 py-14 text-paper sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-300">
              1-on-1 Mentorship
            </p>
            <h2
              id="home-mentorship-heading"
              className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"
            >
              Never learn alone. Guided 1-on-1 by working practitioners.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-200">
              Every enrolled seeker is paired with a real mentor for live feedback, private 1-on-1 coaching, and continuous accountability — while skilled mentors get paid to guide cohorts.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/courses"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white transition hover:bg-brand-800"
              >
                <span>Choose a mentored course</span>
                <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
              </Link>
              <Link
                href="/dashboard/mentor/apply"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Apply to mentor
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 lg:col-span-7 lg:grid-cols-1">
            {BENEFITS.map(({ title, body, Icon }) => (
              <div
                key={title}
                className="flex items-start gap-4 rounded-2xl border border-ink-700/70 bg-ink-900/90 p-5"
              >
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand-500/40 bg-brand-500/15 text-brand-300">
                  <Icon fontSize="small" aria-hidden />
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-white">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-200">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
