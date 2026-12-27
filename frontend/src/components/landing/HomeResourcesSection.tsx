"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import ArrowForward from "@mui/icons-material/ArrowForward";
import type { ResourceArticleCard } from "@/lib/types";

export default function HomeResourcesSection({ articles }: { articles?: ResourceArticleCard[] }) {
  const items = articles && articles.length > 0 ? articles.slice(0, 3) : [];

  return (
    <section
      id="free-resources"
      aria-labelledby="home-resources-heading"
      className="border-t border-rule bg-paper py-14 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5">
          <div>
            <h2
              id="home-resources-heading"
              className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
            >
              Free open study notes
            </h2>
            <p className="mt-1 text-sm text-ink-2">
              Structured guides across tech and alternate skills, without paywalls.
            </p>
          </div>

          <Link
            href="/resources"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 transition-colors hover:text-brand-800"
          >
            <span>All resources</span>
            <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
          </Link>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-rule bg-[#ffffff]">
          {items.length > 0 ? (
            <div className="grid divide-y divide-rule lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              {items.map((article) => (
                <Link
                  key={article.id}
                  href={`/resources/${article.slug}`}
                  className="group flex flex-col justify-between p-5 transition-colors hover:bg-paper-2/60 sm:p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 text-xs font-mono">
                      <span className="truncate font-semibold uppercase tracking-wide text-brand-700">
                        {article.category?.name ?? "Guide"}
                      </span>
                      <span className="shrink-0 text-muted tabular-nums">
                        <NumberFlow value={article.estimatedMinutes || 5} suffix=" min read" />
                      </span>
                    </div>

                    <h3 className="mt-3 line-clamp-2 font-display text-lg font-semibold leading-snug text-ink transition-colors group-hover:text-brand-700">
                      {article.title}
                    </h3>
                  </div>

                  <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-ink-2 transition-colors group-hover:text-brand-700">
                    <span>Read guide</span>
                    <ArrowForward sx={{ fontSize: 14 }} aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 text-sm text-ink-2">
              <span>Published study modules appear here at zero cost.</span>
              <Link href="/resources" className="font-semibold text-brand-700 hover:underline">
                Open library &rarr;
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
