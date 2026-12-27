import Link from "next/link";
import Image from "next/image";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { cn } from "@/lib/cn";
import type { OrganizationItem } from "@/lib/types";
import PartnerMarqueeTrack from "./PartnerMarqueeTrack";

export default function PartnerStrip({
  items,
  className,
  divider = true,
  scroll = false,
  showAll = true,
  flush = false,
}: {
  items?: OrganizationItem[];
  className?: string;
  divider?: boolean;
  scroll?: boolean;
  showAll?: boolean;
  flush?: boolean;
}) {
  const partners = (items ?? [])
    .filter((o) => Boolean(o.logoUrl))
    .map((o) => ({ src: o.logoUrl as string, name: o.name }));

  if (partners.length === 0) return null;

  return (
    <section
      aria-label="Partner schools we work with"
      className={cn("bg-paper-2", divider && "border-y border-rule", className)}
    >
      <div
        className={cn(
          flush ? "w-full" : "mx-auto max-w-6xl px-4 sm:px-6 lg:px-8",
          divider ? (scroll ? "py-7 sm:py-8" : "py-8") : flush ? "" : "py-2",
        )}
      >
        {scroll ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-2 sm:text-sm">
              <p className="font-medium">
                Trusted by partner schools &amp; classrooms across Kakinada and Hyderabad
              </p>
              {showAll && (
                <Link
                  href="/partners"
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 transition-colors hover:text-brand-800"
                >
                  <span>View partners</span>
                  <ArrowForward fontSize="inherit" aria-hidden />
                </Link>
              )}
            </div>
            <PartnerMarqueeTrack partners={partners} />
          </>
        ) : (
          <>
            <p className="text-center text-xs font-semibold text-muted">Partner schools</p>
            <ul className="mt-5 flex flex-wrap items-stretch justify-center gap-3 sm:gap-4">
              {partners.map((p) => (
                <li
                  key={p.name}
                  className="flex w-[calc(50%-0.375rem)] flex-col items-center justify-between gap-2.5 rounded-xl border border-rule bg-paper px-4 py-4 transition-colors hover:border-brand-300 sm:w-[calc(33.333%-0.7rem)] lg:w-[calc(25%-0.75rem)]"
                >
                  <div className="flex h-16 items-center justify-center">
                    <Image
                      src={p.src}
                      alt={p.name}
                      width={160}
                      height={64}
                      loading="lazy"
                      className="max-h-14 w-auto max-w-full object-contain"
                    />
                  </div>
                  <span className="text-center text-xs font-semibold leading-snug text-ink-900">{p.name}</span>
                </li>
              ))}
            </ul>
            {showAll && (
              <p className="mt-6 text-center text-xs font-semibold text-muted">
                <Link href="/partners" className="text-brand-700 hover:text-brand-800 hover:underline">
                  View partner schools and programs
                </Link>
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
