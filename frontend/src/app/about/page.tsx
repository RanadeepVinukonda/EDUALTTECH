import type { Metadata } from "next";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import ChevronRight from "@mui/icons-material/ChevronRight";
import Explore from "@mui/icons-material/Explore";
import LibraryBooks from "@mui/icons-material/LibraryBooks";
import Handshake from "@mui/icons-material/Handshake";
import Terminal from "@mui/icons-material/Terminal";
import Lightbulb from "@mui/icons-material/Lightbulb";
import WorkspacePremium from "@mui/icons-material/WorkspacePremium";
import Psychology from "@mui/icons-material/Psychology";
import School from "@mui/icons-material/School";
import TeamShowcase from "@/components/landing/TeamShowcase";
import CoverImage from "@/components/ui/CoverImage";
import { publicFetch } from "@/lib/server-api";
import { siteUrl } from "@/lib/site";
import { TEAM, type TeamMember } from "@/lib/team";
import type { ProgramItem, WorkItem } from "@/lib/types";
import { CORE_KEYWORDS, breadcrumbSchema, buildPageMetadata, mergeKeywords, safeJsonLd } from "@/lib/seo";

const wrap = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

export const metadata: Metadata = buildPageMetadata({
  title: "About Us, Team & Services",
  description:
    "EduAltTech is powered by Setsuzoku in Kakinada — uniting practical education, alternate arts, school programs, our team, and services.",
  path: "/about",
  keywords: mergeKeywords(CORE_KEYWORDS, [
    "Setsuzoku",
    "Powered by Setsuzoku",
    "about EduAltTech",
    "EduAltTech team",
    "EduAltTech services",
  ]),
});

const HERO_PILLARS = ["Courses", "Alternate education", "Tuition", "School programs", "Paid mentoring"];

const COMMITMENTS = [
  {
    title: "Education and alternate education",
    body: "Structured courses and alternate learning routes to the same practical outcomes when standard paths don't fit.",
    Icon: Explore,
  },
  {
    title: "Tuition facilities",
    body: "Guided tuition and coaching alongside courses: subject support, doubt sessions, and hands-on practice online and in person.",
    Icon: LibraryBooks,
  },
  {
    title: "Employment for skilled people",
    body: "We recruit skilled practitioners, train them as mentors and tutors, and pay them to teach.",
    Icon: Handshake,
  },
];

const APPROACH = [
  {
    title: "Learn by building",
    body: "Skills are formed by making things, not just reading. Every course centers on practical work you carry out yourself.",
    Icon: Terminal,
  },
  {
    title: "Understand the problem first",
    body: "Before choosing a tool, learners study the real problem in front of them — the same discipline we apply to our own projects.",
    Icon: Lightbulb,
  },
  {
    title: "Connect tech & entrepreneurship",
    body: "Building something useful and making it sustainable are different skills. We treat both as one capability.",
    Icon: WorkspacePremium,
  },
  {
    title: "Aim beyond theory",
    body: "The goal is a working outcome: a prototype, a small venture, or a tool that solves a real problem around you.",
    Icon: Psychology,
  },
];

const CORE_SERVICES = [
  {
    title: "Dual-track courses",
    tag: "Tech & Arts",
    body: "Hands-on cohorts across Technology & Professional tracks and Alternate Arts with mentor-guided projects.",
    Icon: School,
  },
  {
    title: "School curriculum programs",
    tag: "For Schools",
    body: "Classroom-integrated AI, coding, and idea-to-product programs delivered with partner institutions.",
    Icon: LibraryBooks,
  },
  {
    title: "Paid practitioner mentoring",
    tag: "Dual Role",
    body: "Seekers learn 1-on-1 while qualified mentors apply to teach cohorts and earn directly.",
    Icon: Handshake,
  },
  {
    title: "Open free resources",
    tag: "Open to All",
    body: "Structured notes, project guides, and cheat sheets kept free without paywalls.",
    Icon: Explore,
  },
];

const FALLBACK_PARTNER_WORK = [
  {
    id: "new-era",
    title: "New Era — AI Course & Awareness",
    summary: "Running applied AI classes and integrating hands-on technology modules directly into the school curriculum.",
    category: "School Curriculum",
    coverUrl: "/media/programs/new-era-program.jpeg",
  },
  {
    id: "sharada",
    title: "Sharada Vidhyalaya — Idea to Product",
    summary: "Guiding school students from problem discovery to working software prototypes tested and presented in class.",
    category: "Classroom Innovation",
    coverUrl: "/media/programs/sharada-vidhyalaya-program.jpeg",
  },
];

interface CmsTeamItem {
  id: string;
  name: string;
  role: string;
  photoUrl: string | null;
}

export default async function AboutPage() {
  const [base, cmsTeam, cmsPrograms, cmsWork] = await Promise.all([
    siteUrl(),
    publicFetch<{ items: CmsTeamItem[] }>("/cms/public/team", {}, 120),
    publicFetch<{ items: ProgramItem[] }>("/cms/public/programs", {}, 120),
    publicFetch<{ items: WorkItem[] }>("/cms/public/work", {}, 120),
  ]);

  const teamMembers: TeamMember[] =
    cmsTeam?.items && cmsTeam.items.length > 0
      ? cmsTeam.items.map((m) => ({ name: m.name, title: m.role, image: m.photoUrl }))
      : TEAM;

  const workItems =
    cmsWork?.items && cmsWork.items.length > 0
      ? cmsWork.items
      : FALLBACK_PARTNER_WORK;

  const programs = cmsPrograms?.items ?? [];

  const breadcrumbJsonLd = breadcrumbSchema(base, [
    { name: "Home", path: "/" },
    { name: "About", path: "/about" },
  ]);

  return (
    <div className="bg-paper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />

      {/* Hero */}
      <section className="border-b border-ink-700 bg-ink-900 text-white">
        <div className={`${wrap} py-10 sm:py-12`}>
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex items-center gap-1.5 text-sm text-white/80">
              <li>
                <Link href="/" className="transition-colors hover:text-white">
                  Home
                </Link>
              </li>
              <li aria-hidden className="text-white/55">
                <ChevronRight fontSize="small" />
              </li>
              <li className="font-medium text-white" aria-current="page">
                About
              </li>
            </ol>
          </nav>

          <div className="max-w-3xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-brand-300">
              Powered by Setsuzoku
            </p>
            <h1 className="mt-2 font-display text-display-s font-semibold leading-[1.06] tracking-tight text-white sm:text-display-m">
              Practical skills, paid mentoring, and real-world programs.
            </h1>
            <p className="mt-3.5 max-w-2xl text-base leading-relaxed text-white/90 sm:text-lg">
              EduAltTech unites learners, working mentors, and partner schools around hands-on outcomes across education and alternate skills.
            </p>

            <ul className="mt-5 flex flex-wrap items-center gap-2">
              {HERO_PILLARS.map((item) => (
                <li
                  key={item}
                  className="rounded-lg border border-white/25 bg-white/15 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/courses"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-brand-800 shadow-sm transition hover:bg-brand-50"
              >
                Explore courses
                <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
              </Link>
              <a
                href="#services"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-white/30 bg-white/15 px-5 text-sm font-semibold text-white transition hover:bg-white/25"
              >
                Services we&apos;ve delivered
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* About Us: Purpose & Three Commitments */}
      <section className="border-b border-rule bg-paper py-10 sm:py-12">
        <div className={`${wrap} grid gap-6 lg:grid-cols-12 lg:items-stretch`}>
          <div className="flex flex-col justify-between rounded-2xl border border-rule bg-[#ffffff] p-6 shadow-elev1 sm:p-8 lg:col-span-5">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
                About Us
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Practical learning, not syllabus completion.
              </h2>
              <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-ink-2 sm:text-base">
                <p>
                  The skills that matter most are learned by doing: building software, mastering an instrument or craft, and solving real problems with practitioner mentors.
                </p>
                <p>
                  EduAltTech exists to close the gap between theory and real capability — giving both seekers and mentors a place to grow together.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-rule pt-4 text-xs font-semibold text-brand-700">
              <span className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1">Hands-on tasks</span>
              <span className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1">Working mentors</span>
              <span className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1">Real outcomes</span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 lg:col-span-7">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
                  Our Commitments
                </p>
                <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink">
                  Learning and livelihood, together.
                </h2>
              </div>
            </div>

            <div className="grid flex-1 gap-4">
              {COMMITMENTS.map(({ title, body, Icon }, i) => (
                <div
                  key={title}
                  className="flex items-start gap-4 rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1 transition-all duration-200 hover:border-brand-300 hover:shadow-elev2"
                >
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-brand-700">
                    <Icon fontSize="small" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
                      <span className="font-mono text-xs font-semibold text-muted">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-ink-2">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Four Principles */}
      <section className="border-b border-rule bg-paper-2 py-10 sm:py-12">
        <div className={wrap}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
                How We Teach
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                Four ideas we work from.
              </h2>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {APPROACH.map(({ title, body, Icon }, i) => (
              <div
                key={title}
                className="flex flex-col rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-700 text-white">
                    <Icon fontSize="small" aria-hidden />
                  </span>
                  <span className="font-mono text-xs font-bold text-muted">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-2 sm:text-sm">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team Section */}
      <section id="team" className="scroll-mt-20 border-b border-rule bg-paper py-10 sm:py-12">
        <div className={wrap}>
          <TeamShowcase members={teamMembers} />
        </div>
      </section>

      {/* Services & School Programs We've Delivered */}
      <section id="services" className="scroll-mt-20 border-b border-rule bg-paper-2 py-10 sm:py-12">
        <div className={wrap}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
                Services &amp; Delivered Work
              </p>
              <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
                What we run across classrooms &amp; cohorts.
              </h2>
            </div>
            <Link
              href="/#school-curriculum"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 hover:text-brand-800"
            >
              <span>Request a school curriculum</span>
              <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CORE_SERVICES.map(({ title, tag, body, Icon }) => (
              <div
                key={title}
                className="flex flex-col justify-between rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-brand-200 bg-brand-50 text-brand-700">
                      <Icon fontSize="small" aria-hidden />
                    </span>
                    <span className="rounded-full border border-rule bg-paper-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-2">
                      {tag}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{body}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Partner Work & Programs Showcase */}
          <div className="mt-8">
            <h3 className="font-display text-lg font-semibold text-ink">
              Services &amp; programs delivered with institutions
            </h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {workItems.map((item) => (
                <article
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-rule bg-[#ffffff] shadow-elev1"
                >
                  {item.coverUrl && (
                    <div className="relative aspect-[16/9] w-full bg-paper-2">
                      <CoverImage src={item.coverUrl} alt={item.title} fallback="" className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div className="p-5">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                      {item.category}
                    </p>
                    <h4 className="mt-1 font-display text-lg font-semibold text-ink">{item.title}</h4>
                    <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{item.summary}</p>
                  </div>
                </article>
              ))}
            </div>

            {programs.length > 0 && (
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {programs.map((prog) => (
                  <div key={prog.id} className="rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                      {prog.organization?.name ?? "Partner Program"}
                    </p>
                    <h4 className="mt-1 font-display text-base font-semibold text-ink">{prog.title}</h4>
                    <p className="mt-1.5 text-sm text-ink-2">{prog.summary}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Powered by Setsuzoku + Get Started */}
      <section className="bg-paper py-10 sm:py-12">
        <div className={`${wrap} grid gap-6 lg:grid-cols-12`}>
          <div className="flex flex-col justify-between rounded-3xl border border-rule bg-[#ffffff] p-6 shadow-elev1 sm:p-8 lg:col-span-5">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
                Parent Company
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-ink">
                Powered by Setsuzoku.
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-2">
                Setsuzoku is the parent company behind EduAltTech — backing every course, partner school curriculum program, and practitioner mentorship cohort we run.
              </p>
            </div>
            <div className="mt-5 border-t border-rule pt-4">
              <Link
                href="https://setsuzoku.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 transition hover:text-brand-800"
              >
                Visit setsuzoku.in
                <ArrowForward fontSize="small" />
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl bg-ink-900 p-6 text-white shadow-elev2 sm:p-8 lg:col-span-7">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-300">
                Get Started
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white">
                Where would you like to start?
              </h2>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-white/85">
                Explore mentor-led courses, browse open free resources, apply to teach a course you know well, or partner with us for a dedicated school curriculum.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/courses"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                Explore courses
                <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
              </Link>
              <Link
                href="/dashboard/mentor/apply"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Apply to mentor
              </Link>
              <Link
                href="/contact"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Contact us
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
