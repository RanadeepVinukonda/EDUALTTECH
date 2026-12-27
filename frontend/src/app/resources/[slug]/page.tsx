import { cache } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { publicFetchStrict } from "@/lib/server-api";
import { siteUrl } from "@/lib/site";
import {
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  breadcrumbSchema,
  buildPageMetadata,
  mergeKeywords,
  safeJsonLd,
} from "@/lib/seo";
import type { ResourceArticleDetailResponse } from "@/lib/types";
import LinkButton from "@/components/ui/LinkButton";
import ResourceArticleReader from "@/components/resources/ResourceArticleReader";

export const dynamic = "force-dynamic";

const loadArticle = cache((slug: string) =>
  publicFetchStrict<ResourceArticleDetailResponse>(`/resources/article/${slug}`, {}, 0),
);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { data } = await loadArticle(slug);
  const article = data?.article;
  if (!article) return { title: "Resource", robots: { index: false, follow: false } };

  const description = article.description?.slice(0, 160) || "A free learning guide on EduAltTech.";
  const keywords = mergeKeywords(
    [
      article.title,
      article.category?.name ?? "",
      article.subcategory?.name ?? "",
      article.difficulty,
    ],
    article.tags,
    ["EduAltTech", "free learning resources", "AI classes in Kakinada", "practical skill courses"],
  );

  return buildPageMetadata({
    title: `${article.title} — Free Learning Guide`,
    description,
    path: `/resources/${article.slug}`,
    type: "article",
    image: article.coverUrl || DEFAULT_OG_IMAGE,
    keywords,
  });
}

export default async function ResourcePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [{ data, error }, base] = await Promise.all([loadArticle(slug), siteUrl()]);

  if (data?.article) {
    const linkedCourse = data.article.linkedCourse ?? data.article.relatedCourse ?? null;
    const hydratedArticle = {
      ...data.article,
      isBookmarked: data.isBookmarked ?? data.article.isBookmarked,
      prevArticle: data.prev ?? data.article.prevArticle ?? null,
      nextArticle: data.next ?? data.article.nextArticle ?? null,
      linkedCourse,
    };

    const articleUrl = `${base}/resources/${hydratedArticle.slug}`;
    const learningResourceJsonLd = {
      "@context": "https://schema.org",
      "@type": ["Article", "LearningResource"],
      "@id": `${articleUrl}#resource`,
      headline: hydratedArticle.title,
      name: hydratedArticle.title,
      description: hydratedArticle.description || "A free learning guide on EduAltTech.",
      url: articleUrl,
      image: hydratedArticle.coverUrl || `${base}${DEFAULT_OG_IMAGE}`,
      educationalLevel: hydratedArticle.difficulty,
      ...(hydratedArticle.estimatedMinutes > 0
        ? { timeRequired: `PT${hydratedArticle.estimatedMinutes}M` }
        : {}),
      ...(hydratedArticle.tags.length > 0 ? { keywords: hydratedArticle.tags } : {}),
      isAccessibleForFree: true,
      inLanguage: "en-IN",
      datePublished: hydratedArticle.createdAt,
      dateModified: hydratedArticle.updatedAt,
      publisher: {
        "@type": "EducationalOrganization",
        "@id": `${base}/#organization`,
        name: SITE_NAME,
        url: base,
      },
      ...(hydratedArticle.category
        ? { about: hydratedArticle.category.name }
        : {}),
      ...(linkedCourse
        ? {
            mentions: {
              "@type": "Course",
              name: linkedCourse.title,
              url: `${base}/courses/${linkedCourse.slug}`,
            },
            isPartOf: {
              "@type": "Course",
              name: linkedCourse.title,
              url: `${base}/courses/${linkedCourse.slug}`,
            },
          }
        : {}),
    };

    const breadcrumbItems: Array<{ name: string; path: string }> = [
      { name: "Home", path: "/" },
      { name: "Resources", path: "/resources" },
    ];
    if (hydratedArticle.category) {
      breadcrumbItems.push({
        name: hydratedArticle.category.name,
        path: `/resources#${hydratedArticle.category.slug}`,
      });
    }
    breadcrumbItems.push({
      name: hydratedArticle.title,
      path: `/resources/${hydratedArticle.slug}`,
    });
    const breadcrumbJsonLd = breadcrumbSchema(base, breadcrumbItems);

    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(learningResourceJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
        />
        <ResourceArticleReader article={hydratedArticle} />
      </>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
        <div role="alert" className="mx-auto max-w-md border-y border-slate-200 bg-paper-2 p-8">
          <h1 className="font-display text-xl font-semibold text-ink-900">We couldn&apos;t load this resource</h1>
          <p className="mt-2 text-sm text-slate-600">There was a problem reaching the server. Please try again.</p>
          <div className="mt-6 flex justify-center gap-3">
            <LinkButton href={`/resources/${slug}`}>Try again</LinkButton>
            <LinkButton href="/resources" variant="secondary">
              All resources
            </LinkButton>
          </div>
        </div>
      </div>
    );
  }

  notFound();
}
