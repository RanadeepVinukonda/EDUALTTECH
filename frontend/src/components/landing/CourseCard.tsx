import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import CoverImage from "@/components/ui/CoverImage";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/cn";

export interface CourseCardCourse {
  slug: string;
  title: string;
  description?: string | null;
  thumbnailUrl?: string | null;
  type?: "EDUCATION" | "ALTERNATIVE_EDUCATION";
  category?: string | null;
  domain?: string | null;
  tags?: string[] | null;
  features?: string[] | null;
  pricePaise?: number;
  currency?: string;
}

/**
 * One course card, used everywhere a course is shown as a tile.
 * The whole card is a single stretched link; row-level controls render above it.
 */
export default function CourseCard({
  course,
  href,
  priceLabel,
  badge,
  progressPct,
  mentor,
  stats,
  actions,
  viewLabel = "View course",
  unavailable = false,
  className,
}: {
  course: CourseCardCourse;
  href?: string;
  priceLabel?: string;
  badge?: React.ReactNode;
  progressPct?: number;
  mentor?: string;
  stats?: { label: string; value: string }[];
  actions?: React.ReactNode;
  viewLabel?: string;
  unavailable?: boolean;
  className?: string;
}) {
  const { slug, title, description, thumbnailUrl, type, category, domain, tags, pricePaise, currency = "INR" } = course;
  const link = href ?? `/courses/${slug}`;
  const price = priceLabel ?? (typeof pricePaise === "number" ? formatPrice(pricePaise, currency) : null);
  const trackLabel =
    type === "ALTERNATIVE_EDUCATION" ? "Alternate arts" : type === "EDUCATION" ? "Tech & Pro" : null;
  const topicLabel = domain || category;
  const eyebrow = trackLabel && topicLabel ? `${trackLabel} · ${topicLabel}` : trackLabel ?? topicLabel;
  const visibleTags = (tags ?? []).filter(Boolean).slice(0, 3);
  const remainingTagCount = Math.max(0, (tags ?? []).filter(Boolean).length - visibleTags.length);
  const showProgress = typeof progressPct === "number";
  const pct = showProgress ? Math.min(100, Math.max(0, progressPct as number)) : 0;

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-rule bg-paper shadow-xs transition-[border-color,box-shadow] duration-200 hover:border-brand-300 hover:shadow-elev2",
        className,
      )}
    >
      {!unavailable && (
        <Link
          href={link}
          aria-label={`View ${title}`}
          className="absolute inset-0 z-10 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
        />
      )}

      <div className="relative aspect-[4/3] overflow-hidden border-b border-rule bg-paper-2">
        <CoverImage
          src={thumbnailUrl ?? null}
          alt=""
          fallback={category ?? title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {badge && (
          <span className="absolute left-3 top-3 rounded-md border border-rule bg-paper px-2.5 py-1 text-xs font-semibold text-ink">
            {badge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        {trackLabel || eyebrow ? (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {trackLabel && (
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-[11px] font-semibold leading-tight",
                  type === "ALTERNATIVE_EDUCATION"
                    ? "bg-warm-100 text-warm-900"
                    : "bg-ink-100 text-ink-800",
                )}
              >
                {trackLabel}
              </span>
            )}
            {topicLabel && <span className="text-xs text-muted">{topicLabel}</span>}
          </div>
        ) : null}

        <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-ink transition-colors group-hover:text-brand-800">
          {title}
        </h3>

        {description && (
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-2">{description}</p>
        )}
        {visibleTags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {visibleTags.map((tag) => (
              <span key={tag} className="rounded-full border border-rule bg-paper-2 px-2.5 py-0.5 text-xs font-medium text-ink-2">
                {tag}
              </span>
            ))}
            {remainingTagCount > 0 && (
              <span className="text-xs font-medium text-muted">+{remainingTagCount}</span>
            )}
          </div>
        )}
        {mentor && <p className="mt-3 text-xs text-muted">Mentor: {mentor}</p>}

        {showProgress ? (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-muted">
              <span>Progress</span>
              <span className="tabular-nums text-brand-700">{pct}%</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-paper-3">
              <span className="block h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : stats && stats.length > 0 ? (
          <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3">
            {stats.map((s) => (
              <div key={s.label} className="min-w-0">
                <dt className="text-xs text-muted">{s.label}</dt>
                <dd className="mt-0.5 truncate text-xs font-semibold text-ink-900">{s.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-rule pt-4">
          <span className="font-display text-sm font-semibold text-ink-900">{price}</span>
          <div className="relative z-20 flex items-center justify-end gap-2">
            {actions}
            {unavailable ? (
              <span className="text-xs font-medium text-muted">Unavailable</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-700 transition group-hover:text-brand-700">
                {viewLabel}
                <ArrowForward sx={{ fontSize: 14 }} aria-hidden />
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
