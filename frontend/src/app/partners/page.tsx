import type { Metadata } from "next";
import Link from "next/link";
import ChevronRight from "@mui/icons-material/ChevronRight";
import { publicFetch } from "@/lib/server-api";
import type { OrganizationItem } from "@/lib/types";
import SectionHeading from "@/components/landing/SectionHeading";
import PartnerStrip from "@/components/landing/PartnerStrip";
import CoverImage from "@/components/ui/CoverImage";
import LinkButton from "@/components/ui/LinkButton";
import DataUnavailable from "@/components/landing/DataUnavailable";
import { siteUrl } from "@/lib/site";
import { CORE_KEYWORDS, breadcrumbSchema, buildPageMetadata, mergeKeywords, safeJsonLd } from "@/lib/seo";

const wrap = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

export const metadata: Metadata = buildPageMetadata({
  title: "Partner Schools",
  description:
    "Partner schools collaborating with EduAltTech on AI classes, practical education, and product-building programs in Kakinada and across India.",
  path: "/partners",
  keywords: mergeKeywords(CORE_KEYWORDS, [
    "school partnerships Kakinada",
    "partner schools EduAltTech",
    "in-school AI programs",
  ]),
});

export const dynamic = "force-dynamic";

export default async function PartnersPage() {
  const [base, orgs] = await Promise.all([
    siteUrl(),
    publicFetch<{ items: OrganizationItem[] }>("/cms/public/organizations", {}, 0),
  ]);
  const items = orgs?.items ?? [];
  const failed = orgs === null;
  const breadcrumbJsonLd = breadcrumbSchema(base, [
    { name: "Home", path: "/" },
    { name: "Partner Schools", path: "/partners" },
  ]);

  return (
    <div className="bg-paper">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <section className="border-b border-slate-200 bg-paper-2">
        <div className={`${wrap} py-12 sm:py-16`}>
          <nav aria-label="Breadcrumb" className="mb-6">
            <ol className="flex items-center gap-1.5 text-sm text-ink-600">
              <li>
                <Link href="/" className="hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2">
                  Home
                </Link>
              </li>
              <li aria-hidden className="text-slate-400">
                <ChevronRight fontSize="small" />
              </li>
              <li className="font-medium text-ink-900" aria-current="page">
                Partner Schools
              </li>
            </ol>
          </nav>
          <SectionHeading
            as="h1"
            title="Partner schools building practical education"
            lead="Supporting applied coding, AI literacy, and student-built projects takes hands-on collaboration with dedicated schools."
          />
        </div>
      </section>

      <PartnerStrip items={items} divider={false} showAll={false} />

      <section className="py-16 sm:py-20">
        <div className={wrap}>
          {failed ? (
            <DataUnavailable label="our partner schools" />
          ) : items.length > 0 ? (
            <div>
              <h2 className="font-display text-xl font-semibold text-ink-900">Schools we partner with</h2>
              <ul className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
                {items.map((o) => (
                  <li key={o.id} className="flex gap-4 py-5">
                    <div className="h-16 w-16 shrink-0 overflow-hidden border border-slate-200 bg-paper">
                      <CoverImage src={o.logoUrl} alt="" fallback={o.name.slice(0, 2).toUpperCase()} className="object-contain p-2" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-display text-base font-semibold text-ink-900">{o.name}</h3>
                      {o.websiteUrl && (
                        <a
                          href={o.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2"
                        >
                          Visit website
                          <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="max-w-3xl rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 sm:p-12">
              <h2 className="font-display text-xl font-semibold text-ink-900">Partners are being listed</h2>
              <p className="mt-3 leading-relaxed text-ink-600">
                We publish organizations only once a relationship is confirmed and cleared for public view.
                If you would like to explore working with EduAltTech, please get in touch.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <LinkButton href="/contact">Contact us</LinkButton>
                <LinkButton href="/services" variant="secondary">
                  Services &amp; Programs
                </LinkButton>
              </div>
            </div>
          )}
        </div>
      </section>

      {items.length > 0 && (
        <section className="border-t border-slate-200 bg-paper-2 py-12 sm:py-16">
          <div className={wrap}>
            <h2 className="max-w-2xl font-display text-3xl font-semibold text-ink-900">
              Interested in partnering with us?
            </h2>
            <p className="mt-4 max-w-xl text-lg text-ink-600">
              Tell us about your school or organization and the problem you would like to work on.
            </p>
            <div className="mt-6">
              <LinkButton href="/contact" size="lg">
                Get in touch
              </LinkButton>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
