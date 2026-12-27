"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import AccessTimeOutlined from "@mui/icons-material/AccessTimeOutlined";
import ArrowForward from "@mui/icons-material/ArrowForward";
import type { ResourceArticleCard } from "@/lib/types";

export default function HomeResourcesSection({ articles }: { articles?: ResourceArticleCard[] }) {
  const items = articles && articles.length > 0 ? articles.slice(0, 3) : [];

  return (
    <section
      id="free-resources"
      aria-labelledby="home-resources-heading"
      className="border-t border-rule bg-paper py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-mono font-semibold uppercase tracking-[0.12em] text-brand-700">
              <MenuBookOutlined sx={{ fontSize: 14 }} aria-hidden />
              <span>Free Resources</span>
            </span>
            <h2
              id="home-resources-heading"
              className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl"
            >
              Open study notes
            </h2>
          </div>

          <Link
            href="/resources"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rule bg-[#ffffff] px-4 text-sm font-semibold text-ink shadow-2xs transition hover:border-brand-300 hover:text-brand-700"
          >
            <span>All notes</span>
            <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.length > 0 ? (
            items.map((article) => (
              <Link
                key={article.id}
                href={`/resources/${article.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-elev2"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-mono font-semibold">
                  <span className="truncate uppercase tracking-wide text-brand-700">
                    {article.category?.name ?? "Guide"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-ink-2 tabular-nums">
                    <AccessTimeOutlined sx={{ fontSize: 12 }} aria-hidden />
                    <NumberFlow value={article.estimatedMinutes || 5} suffix="m" />
                  </span>
                </div>

                <h3 className="mt-3 line-clamp-2 font-display text-lg font-semibold leading-snug text-ink group-hover:text-brand-700">
                  {article.title}
                </h3>

                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-brand-700">
                  <span>Open</span>
                  <ArrowForward sx={{ fontSize: 14 }} aria-hidden />
                </span>
              </Link>
            ))
          ) : (
            <div className="col-span-full flex items-center justify-between gap-4 rounded-2xl border border-rule bg-[#ffffff] px-5 py-4 text-sm text-ink-2">
              <span>Published study modules appear here at zero cost.</span>
              <Link href="/resources" className="shrink-0 font-semibold text-brand-700 hover:underline">
                Browse library &rarr;
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
