import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { publicFetch } from "@/lib/server-api";
import type { CourseListItem, ResourceLearningPathCategory } from "@/lib/types";

export const dynamic = "force-dynamic";

const PUBLIC_ROUTES: Array<{ path: string; priority: number; freq: MetadataRoute.Sitemap[number]["changeFrequency"] }> = [
  { path: "", priority: 1, freq: "weekly" },
  { path: "/courses", priority: 0.9, freq: "weekly" },
  { path: "/resources", priority: 0.85, freq: "weekly" },
  { path: "/services", priority: 0.8, freq: "monthly" },
  { path: "/mentor", priority: 0.7, freq: "monthly" },
  { path: "/team", priority: 0.6, freq: "monthly" },
  { path: "/partners", priority: 0.5, freq: "monthly" },
  { path: "/about", priority: 0.6, freq: "monthly" },
  { path: "/contact", priority: 0.6, freq: "yearly" },
  { path: "/faq", priority: 0.5, freq: "monthly" },
  { path: "/privacy", priority: 0.3, freq: "yearly" },
  { path: "/terms", priority: 0.3, freq: "yearly" },
  { path: "/refund-policy", priority: 0.3, freq: "yearly" },
];

const STATIC_LAST_MODIFIED = new Date("2025-12-20T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = await siteUrl();
  const fallbackDate = STATIC_LAST_MODIFIED;

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_ROUTES.map((r) => ({
    url: `${base}${r.path}`,
    lastModified: fallbackDate,
    changeFrequency: r.freq,
    priority: r.priority,
  }));

  // The backend caps `limit` at 50, so page through the catalogue.
  // ponytail: 40-page ceiling (2000 courses); raise if the catalogue outgrows it.
  const courseEntries: MetadataRoute.Sitemap = [];
  const seenCourseSlugs = new Set<string>();
  for (let page = 1; page <= 40; page++) {
    const batch = await publicFetch<{ items: CourseListItem[]; hasMore?: boolean }>(
      "/courses",
      { limit: 50, page, sort: "newest" },
      3600,
    );
    const items = batch?.items ?? [];
    for (const c of items) {
      if (!c.slug || seenCourseSlugs.has(c.slug)) continue;
      seenCourseSlugs.add(c.slug);
      courseEntries.push({
        url: `${base}/courses/${c.slug}`,
        lastModified: fallbackDate,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    if (!batch?.hasMore || items.length === 0) break;
  }

  // Include every published free resource tutorial from the learning path.
  const resourceEntries: MetadataRoute.Sitemap = [];
  const seenResourceSlugs = new Set<string>();
  const learningPath = await publicFetch<{ categories: ResourceLearningPathCategory[] }>(
    "/resources/learning-path",
    {},
    3600,
  );
  for (const cat of learningPath?.categories ?? []) {
    const articles = [
      ...cat.articles,
      ...cat.subcategories.flatMap((sub) => sub.articles),
    ];
    for (const article of articles) {
      if (!article.slug || seenResourceSlugs.has(article.slug)) continue;
      seenResourceSlugs.add(article.slug);
      const parsedDate = article.createdAt ? new Date(article.createdAt) : fallbackDate;
      resourceEntries.push({
        url: `${base}/resources/${article.slug}`,
        lastModified: Number.isNaN(parsedDate.getTime()) ? fallbackDate : parsedDate,
        changeFrequency: "weekly",
        priority: 0.7,
      });
    }
  }

  return [...staticEntries, ...courseEntries, ...resourceEntries];
}
