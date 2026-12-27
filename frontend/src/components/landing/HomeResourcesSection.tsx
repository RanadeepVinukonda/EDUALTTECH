import Link from "next/link";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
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
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-mono font-semibold uppercase tracking-[0.12em] text-brand-700">
              <MenuBookOutlined sx={{ fontSize: 15 }} aria-hidden />
              <span>Free Open Resources</span>
            </div>
            <h2
              id="home-resources-heading"
              className="mt-3 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl"
            >
              Open notes, curated by our team — zero paywall.
            </h2>
            <p className="mt-2 text-base text-ink-2">
              Read structured study modules across education and alternate skills before joining a cohort.
            </p>
          </div>
          <Link
            href="/resources"
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-rule bg-[#ffffff] px-5 text-sm font-semibold text-ink shadow-2xs transition hover:border-brand-300 hover:text-brand-700"
          >
            <span>Browse all resources</span>
            <ArrowForward sx={{ fontSize: 16 }} aria-hidden />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.length > 0 ? (
            items.map((article) => (
              <Link
                key={article.id}
                href={`/resources/${article.slug}`}
                className="group flex flex-col justify-between rounded-2xl border border-rule bg-[#ffffff] p-5 shadow-elev1 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-elev2"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-mono font-semibold uppercase tracking-wide text-brand-700">
                    <span>{article.category?.name ?? "Free Guide"}</span>
                    <span className="text-muted">{article.estimatedMinutes} min</span>
                  </div>
                  <h3 className="mt-2.5 font-display text-lg font-semibold text-ink group-hover:text-brand-700">
                    {article.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-2">
                    {article.description || article.subcategory?.name || "Open tutorial managed inside the EduAltTech resource library."}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700">
                  <span>Read free module</span>
                  <ArrowForward sx={{ fontSize: 14 }} aria-hidden />
                </span>
              </Link>
            ))
          ) : (
            <div className="col-span-full rounded-2xl border border-rule bg-[#ffffff] px-6 py-8 text-center text-sm text-ink-2">
              Open study modules published in the resource library will appear here automatically.{" "}
              <Link href="/resources" className="font-semibold text-brand-700 hover:underline">
                Open resource library
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
