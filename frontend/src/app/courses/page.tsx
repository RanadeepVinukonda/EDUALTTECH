import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import ChevronRight from "@mui/icons-material/ChevronRight";
import CourseBrowser from "@/components/courses/CourseBrowser";
import CatalogDotBackdrop from "@/components/ui/CatalogDotBackdrop";
import { publicFetch } from "@/lib/server-api";
import { siteUrl } from "@/lib/site";
import {
  CORE_KEYWORDS,
  breadcrumbSchema,
  buildPageMetadata,
  courseItemListSchema,
  mergeKeywords,
  safeJsonLd,
} from "@/lib/seo";
import type { CourseListItem } from "@/lib/types";

export const metadata: Metadata = buildPageMetadata({
  title: "Courses — AI, Tech & Creative Arts in Kakinada & Online",
  description:
    "Browse published EduAltTech courses in AI, software engineering, entrepreneurship, and creative arts — structured roadmaps with working mentors in Kakinada and online.",
  path: "/courses",
  keywords: mergeKeywords(CORE_KEYWORDS, [
    "best AI classes",
    "AI & machine learning courses",
    "software engineering roadmap",
    "music and creative arts courses",
    "verified certificate courses",
  ]),
});

interface CourseListResponse {
  items: CourseListItem[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const [base, coursesRes, categoriesRes] = await Promise.all([
    siteUrl(),
    publicFetch<CourseListResponse>("/courses", { limit: 12, page: 1, sort: "newest" }, 0),
    publicFetch<{ categories: string[] }>("/courses/categories", {}, 0),
  ]);

  const initialItems = coursesRes?.items ?? [];
  const initialTotal = coursesRes?.total ?? initialItems.length;
  const initialHasMore = coursesRes?.hasMore ?? false;
  const initialCategories = categoriesRes?.categories ?? [];

  const breadcrumbJsonLd = breadcrumbSchema(base, [
    { name: "Home", path: "/" },
    { name: "Courses", path: "/courses" },
  ]);

  const collectionJsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${base}/courses#collection`,
    name: "EduAltTech Course Catalog",
    description:
      "Mentor-led practical courses in Artificial Intelligence, software engineering, entrepreneurship, and creative arts offered online and in Kakinada.",
    url: `${base}/courses`,
    isPartOf: { "@id": `${base}/#website` },
    publisher: { "@id": `${base}/#organization` },
    ...(initialItems.length > 0
      ? { mainEntity: courseItemListSchema(base, initialItems) }
      : {}),
  };

  return (
    <div className="bg-paper">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
      />

      {/* Interactive Catalog Header */}
      <section className="relative overflow-hidden border-b border-rule bg-paper-2">
        <CatalogDotBackdrop baseColor="#778da9" activeColor="#038c3e" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(65,90,119,0.10),transparent_55%)]"
        />

        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center gap-1.5 text-sm text-muted">
              <li>
                <Link href="/" className="transition-colors hover:text-ink">
                  Home
                </Link>
              </li>
              <li aria-hidden className="text-muted/70">
                <ChevronRight fontSize="small" />
              </li>
              <li className="font-medium text-ink" aria-current="page">
                Courses
              </li>
            </ol>
          </nav>

          <div className="max-w-2xl">
            <h1 className="font-display text-display-s font-semibold leading-[1.06] tracking-tight text-ink">
              Courses
            </h1>
            <p className="mt-3 text-base text-ink-2 sm:text-lg">
              Mentor-led practical programs across tech and creative arts.
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Catalog Browser */}
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-2xl border border-rule bg-[#ffffff] shadow-elev1">
                  <div className="aspect-[16/10] w-full animate-pulse bg-paper-2" />
                  <div className="space-y-3 p-5">
                    <div className="h-4 w-1/3 animate-pulse rounded bg-paper-2" />
                    <div className="h-5 w-2/3 animate-pulse rounded bg-paper-2" />
                    <div className="h-4 w-full animate-pulse rounded bg-paper-2" />
                  </div>
                </div>
              ))}
            </div>
          }
        >
          <CourseBrowser
            initialItems={coursesRes ? initialItems : undefined}
            initialTotal={coursesRes ? initialTotal : undefined}
            initialHasMore={coursesRes ? initialHasMore : undefined}
            initialCategories={categoriesRes ? initialCategories : undefined}
          />
        </Suspense>
      </div>
    </div>
  );
}
