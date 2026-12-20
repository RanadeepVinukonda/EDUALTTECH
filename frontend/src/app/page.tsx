import type { Metadata } from "next";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import HomeAuthRedirect from "@/components/layout/HomeAuthRedirect";
import Hero from "@/components/landing/Hero";
import TrustCredibility from "@/components/landing/TrustCredibility";
import Offerings from "@/components/landing/Offerings";
import CurriculumPreview from "@/components/landing/CurriculumPreview";
import Pathway from "@/components/landing/Pathway";
import { publicFetch } from "@/lib/server-api";
import { siteUrl } from "@/lib/site";
import { formatPrice } from "@/lib/format";
import {
  CORE_KEYWORDS,
  buildPageMetadata,
  courseItemListSchema,
  mergeKeywords,
  safeJsonLd,
} from "@/lib/seo";
import type { CourseListItem } from "@/lib/types";

export const metadata: Metadata = buildPageMetadata({
  title: "EduAltTech — Best AI Classes in Kakinada & Online | Practical Skill Courses",
  description:
    "Join EduAltTech for the best AI classes in Kakinada and online, mentor-led practical skill courses across technology and creative arts, and free open learning resources. A Setsuzoku edtech startup.",
  path: "/",
  absoluteTitle: true,
  keywords: mergeKeywords(CORE_KEYWORDS, [
    "best AI classes",
    "AI & software engineering courses",
    "creative arts classes Kakinada",
    "free open notes",
  ]),
});

export default async function HomePage() {
  const [base, coursesRes] = await Promise.all([
    siteUrl(),
    publicFetch<{ items: CourseListItem[] }>("/courses", { limit: 12, page: 1, sort: "newest" }, 120),
  ]);
  const featuredCourses = coursesRes?.items ?? [];
  const previewCourses = coursesRes ? featuredCourses.slice(0, 4) : undefined;
  const itemListJsonLd =
    featuredCourses.length > 0 ? courseItemListSchema(base, featuredCourses) : null;

  return (
    <main className="min-h-screen bg-paper">
      {itemListJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }}
        />
      )}

      <HomeAuthRedirect />

      <Hero />

      <TrustCredibility />

      <Offerings />

      <CurriculumPreview initialItems={previewCourses} />

      {/* Server-rendered Featured Courses Directory for direct 1-click discovery */}
      <section
        aria-labelledby="featured-directory-heading"
        className="border-b border-rule bg-paper py-12 sm:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 border-b border-rule pb-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-mono font-semibold uppercase tracking-[0.12em] text-brand-700">
                Course Directory · Kakinada &amp; Online Cohorts
              </p>
              <h2
                id="featured-directory-heading"
                className="mt-1.5 font-display text-section font-semibold leading-tight tracking-tight text-ink"
              >
                Explore published courses directly
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-2 sm:text-base">
                Practical skill courses in AI, software engineering, entrepreneurship, and creative arts — available online and across partner classrooms in Kakinada, Andhra Pradesh.
              </p>
            </div>
            <Link
              href="/courses"
              className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-800"
            >
              View full catalog
              <ArrowForward fontSize="inherit" aria-hidden />
            </Link>
          </div>

          {featuredCourses.length > 0 ? (
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {featuredCourses.map((c) => {
                const trackLabel =
                  c.type === "ALTERNATIVE_EDUCATION" ? "Alternate arts" : "Tech & Pro";
                const categoryLabel = c.domain || c.category;
                return (
                  <li key={c.id} className="flex">
                    <Link
                      href={`/courses/${c.slug}`}
                      className="group flex w-full flex-col justify-between rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-elev2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-800">
                            {trackLabel}
                          </span>
                          {categoryLabel && (
                            <span className="rounded-full border border-rule bg-paper-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-2">
                              {categoryLabel}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-3 font-display text-base font-semibold leading-snug text-ink transition-colors group-hover:text-brand-800">
                          {c.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-ink-2">
                          {c.description}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-rule/80 pt-3 text-xs">
                        <span className="font-display font-semibold text-ink">
                          {formatPrice(c.pricePaise, c.currency)}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-brand-700 group-hover:text-brand-800">
                          Open course
                          <ArrowForward
                            sx={{ fontSize: 14 }}
                            aria-hidden
                            className="transition-transform group-hover:translate-x-0.5"
                          />
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-8 flex flex-col items-start justify-between gap-4 rounded-2xl border border-rule bg-paper-2 p-6 sm:flex-row sm:items-center">
              <p className="text-sm leading-relaxed text-ink-2">
                Browse all published courses in AI, technology, and alternate education, or start with our free open learning library.
              </p>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link
                  href="/courses"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                >
                  Browse courses
                  <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
                </Link>
                <Link
                  href="/resources"
                  className="inline-flex items-center rounded-xl border border-rule bg-[#ffffff] px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-paper"
                >
                  Free resources
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>

      <Pathway />

      <section className="bg-brand-900 py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-section font-semibold leading-tight text-white">
              Mentored courses. Paid teaching.
            </h2>
            <p className="max-w-md text-sm leading-relaxed text-brand-100/85">
              Start learning with working mentors, explore free open notes, or teach a course you know well.
            </p>
          </div>
          <div className="mt-10 grid border-t border-white/20 sm:grid-cols-2 lg:grid-cols-3">
            <Link
              href="/courses"
              className="group flex min-h-28 flex-col justify-between gap-5 border-b border-white/20 py-5 text-white transition-colors hover:text-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:border-r sm:pr-6 lg:border-b-0"
            >
              <span className="font-display text-lg font-semibold">Courses</span>
              <span className="inline-flex items-center gap-2 text-sm text-brand-100 group-hover:text-white">
                Explore courses <ArrowForward fontSize="small" aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
            <Link
              href="/mentor"
              className="group flex min-h-28 flex-col justify-between gap-5 border-b border-white/20 py-5 text-white transition-colors hover:text-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:pl-6 lg:border-b-0 lg:border-r lg:px-6"
            >
              <span className="font-display text-lg font-semibold">Mentoring</span>
              <span className="inline-flex items-center gap-2 text-sm text-brand-100 group-hover:text-white">
                Apply to mentor <ArrowForward fontSize="small" aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
            <Link
              href="/resources"
              className="group flex min-h-28 flex-col justify-between gap-5 py-5 text-white transition-colors hover:text-brand-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:col-span-2 lg:col-span-1 lg:pl-6"
            >
              <span className="font-display text-lg font-semibold">Open resources</span>
              <span className="inline-flex items-center gap-2 text-sm text-brand-100 group-hover:text-white">
                Browse free lessons <ArrowForward fontSize="small" aria-hidden className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
