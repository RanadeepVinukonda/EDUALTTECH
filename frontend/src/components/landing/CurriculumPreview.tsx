"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { api } from "@/lib/api";
import type { CourseListItem } from "@/lib/types";
import CourseCardLive from "./CourseCardLive";

interface ListResponse {
  items: CourseListItem[];
  total: number;
  hasMore: boolean;
}

export default function CurriculumPreview({ initialItems }: { initialItems?: CourseListItem[] } = {}) {
  const hasSeed = initialItems !== undefined;
  const [items, setItems] = useState<CourseListItem[]>(initialItems ?? []);
  const [loading, setLoading] = useState(!hasSeed);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (hasSeed && reloadKey === 0) return;
    const ctrl = new AbortController();
    setLoading(true);
    setError(null);
    api<ListResponse>("/courses", {
      method: "GET",
      auth: false,
      signal: ctrl.signal,
      query: { sort: "newest", page: 1, limit: 3 },
    })
      .then((d) => setItems(d.items))
      .catch(() => {
        if (ctrl.signal.aborted) return;
        setError("Courses unavailable");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [hasSeed, reloadKey]);

  return (
    <section
      className="home-section home-section--roomy border-y border-rule bg-paper-2"
      aria-labelledby="courses-heading"
      aria-busy={loading || undefined}
    >
      <div className="home-shell">
        <div className="flex flex-col gap-6 border-b border-rule pb-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2
              id="courses-heading"
              className="font-display text-section font-semibold leading-tight tracking-tight text-ink-900"
            >
              Live courses
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-2 sm:text-lg">
              Open a course to see its roadmap, mentor, meetings, and price.
            </p>
          </div>
          <Link
            href="/courses"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-ink-900 transition hover:text-brand-700"
          >
            All courses
            <ArrowForward fontSize="inherit" aria-hidden />
          </Link>
        </div>

        {loading ? (
          <>
            <span role="status" className="sr-only">
              Loading courses
            </span>
            <div className="home-course-grid mt-8" aria-hidden>
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="overflow-hidden rounded-xl border border-rule bg-paper">
                  <div className="aspect-[4/3] w-full bg-paper-3" />
                  <div className="space-y-3 p-5">
                    <div className="h-4 w-1/3 rounded bg-paper-3" />
                    <div className="h-5 w-2/3 rounded bg-paper-3" />
                    <div className="h-4 w-full rounded bg-paper-3" />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : error ? (
          <div role="alert" className="mt-8 rounded-xl border border-rule bg-paper p-8 text-center">
            <h3 className="font-display text-lg font-semibold text-ink-900">{error}</h3>
            <p className="mt-2 text-sm text-ink-2">Try again, or browse all courses.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2">
              <button
                type="button"
                onClick={() => setReloadKey((key) => key + 1)}
                className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                Try again
              </button>
              <Link
                href="/courses"
                className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-ink-900 transition-colors hover:text-brand-700"
              >
                Browse catalog
              </Link>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 rounded-xl border border-dashed border-rule bg-paper p-10 text-center">
            <h3 className="font-display text-lg font-semibold text-ink-900">No courses to show</h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-2">
              Browse the catalog or explore free learning resources.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2">
              <Link
                href="/courses"
                className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800"
              >
                Browse catalog
              </Link>
              <Link
                href="/resources"
                className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-ink-900 transition-colors hover:text-brand-700"
              >
                Read free notes
              </Link>
            </div>
          </div>
        ) : (
          <div className="home-course-grid mt-8">
            {items.map((course) => (
              <CourseCardLive key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
