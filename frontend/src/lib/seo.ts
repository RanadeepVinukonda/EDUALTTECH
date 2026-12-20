import type { Metadata } from "next";
import type { CourseDetail, CourseListItem } from "@/lib/types";

export const SITE_NAME = "EduAltTech";
export const DEFAULT_OG_IMAGE = "/media/photos/og-image.jpg";

export const SOCIAL_PROFILES = [
  "https://www.linkedin.com/company/edu-alt-tech",
  "https://www.instagram.com/edu_alt_tech",
  "https://www.youtube.com/channel/UCq3ypxwZISoYOVgJyp0KQFg",
  "https://www.facebook.com/share/1A5wVtFiQc/",
] as const;

export const SITE_DESCRIPTION =
  "EduAltTech (Edu Alt Tech) — an edtech startup by Setsuzoku offering AI classes in Kakinada & online, practical skill courses across technology and creative arts, working AI coding mentors, and free open learning resources.";

export const CORE_KEYWORDS = [
  "EduAltTech",
  "Edu Alt Tech",
  "AI classes in Kakinada",
  "best AI classes in Kakinada",
  "AI courses Kakinada",
  "AI coding mentors",
  "edu startups",
  "edtech startup India",
  "practical skill courses",
  "technology and creative arts classes",
  "mentor-led courses Kakinada",
  "online courses India",
] as const;

export interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  image?: string | null;
  type?: "website" | "article";
  /** Use exact full title without applying the root `%s · EduAltTech` template. */
  absoluteTitle?: boolean;
}

/** Deduplicate and filter empty keyword strings. */
export function mergeKeywords(...groups: Array<readonly string[] | undefined>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const group of groups) {
    if (!group) continue;
    for (const raw of group) {
      const val = raw.trim();
      if (!val) continue;
      const key = val.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(val);
    }
  }
  return out;
}

/**
 * Shared Metadata builder so canonical, OpenGraph, and Twitter cards stay
 * synchronized across every public route.
 */
export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  image,
  type = "website",
  absoluteTitle = false,
}: PageMetadataInput): Metadata {
  const ogImage = image || DEFAULT_OG_IMAGE;
  const fullTitle = absoluteTitle || title.includes(SITE_NAME) ? title : `${title} · ${SITE_NAME}`;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: { canonical: path },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: "en_IN",
      url: path,
      title: fullTitle,
      description,
      images: [{ url: ogImage, width: 1200, height: 630, alt: fullTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [ogImage],
    },
  };
}

/** Escapes `<` so CMS strings cannot prematurely close a JSON-LD script tag. */
export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function breadcrumbSchema(
  base: string,
  items: Array<{ name: string; path: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.path === "/" ? base : item.path.startsWith("http") ? item.path : `${base}${item.path}`,
    })),
  };
}

export function itemListSchema(
  items: Array<{ name: string; url: string; description?: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: items.length,
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      url: item.url,
      ...(item.description ? { description: item.description } : {}),
    })),
  };
}

/** Build Schema.org ItemList embedding rich Course nodes for catalog & landing pages. */
export function courseItemListSchema(base: string, courses: CourseListItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    numberOfItems: courses.length,
    itemListElement: courses.map((c, idx) => {
      const courseUrl = `${base}/courses/${c.slug}`;
      const topics = mergeKeywords([c.domain, c.category], c.tags, c.features);
      return {
        "@type": "ListItem",
        position: idx + 1,
        url: courseUrl,
        item: {
          "@type": "Course",
          "@id": `${courseUrl}#course`,
          name: c.title,
          description: c.description,
          url: courseUrl,
          courseCode: c.slug,
          ...(c.thumbnailUrl ? { image: c.thumbnailUrl } : {}),
          ...(c.gradeLevel ? { educationalLevel: c.gradeLevel } : {}),
          ...(topics.length > 0 ? { teaches: topics, about: topics } : {}),
          inLanguage: "en-IN",
          provider: {
            "@type": "EducationalOrganization",
            "@id": `${base}/#organization`,
            name: SITE_NAME,
            url: base,
          },
          offers: {
            "@type": "Offer",
            price: (c.pricePaise / 100).toFixed(2),
            priceCurrency: c.currency,
            category: c.pricePaise === 0 ? "Free" : "Paid",
            availability: "https://schema.org/InStock",
            url: courseUrl,
          },
          hasCourseInstance: {
            "@type": "CourseInstance",
            courseMode: ["online", "blended"],
          },
        },
      };
    }),
  };
}

/** Build Schema.org Course JSON-LD for a dedicated `/courses/[slug]` page. */
export function courseDetailSchema(base: string, course: CourseDetail, lessonsTotal: number) {
  const courseUrl = `${base}/courses/${course.slug}`;
  const workload =
    course.durationHours && course.durationHours > 0
      ? `PT${course.durationHours}H`
      : lessonsTotal > 0
        ? `PT${lessonsTotal}H`
        : undefined;
  const topics = mergeKeywords([course.domain, course.category], course.tags, course.features);
  const teaches = mergeKeywords(course.learningOutcomes, course.tags, course.features);
  const instructors = course.mentors.map((m) => ({
    "@type": "Person",
    name: `${m.user.firstName} ${m.user.lastName}`.trim(),
    ...(m.user.bio ? { description: m.user.bio } : {}),
  }));

  return {
    "@context": "https://schema.org",
    "@type": "Course",
    "@id": `${courseUrl}#course`,
    name: course.title,
    description: course.description,
    url: courseUrl,
    courseCode: course.slug,
    ...(course.thumbnailUrl ? { image: course.thumbnailUrl } : { image: `${base}${DEFAULT_OG_IMAGE}` }),
    ...(course.level || course.gradeLevel ? { educationalLevel: course.level || course.gradeLevel } : {}),
    ...(teaches.length > 0 ? { teaches } : {}),
    ...(topics.length > 0 ? { about: topics } : {}),
    provider: {
      "@type": "EducationalOrganization",
      "@id": `${base}/#organization`,
      name: SITE_NAME,
      url: base,
    },
    inLanguage: "en-IN",
    offers: {
      "@type": "Offer",
      price: (course.pricePaise / 100).toFixed(2),
      priceCurrency: course.currency,
      category: course.pricePaise === 0 ? "Free" : "Paid",
      availability: "https://schema.org/InStock",
      url: courseUrl,
    },
    hasCourseInstance: [
      {
        "@type": "CourseInstance",
        courseMode: "online",
        ...(workload ? { courseWorkload: workload } : {}),
        ...(instructors.length > 0 ? { instructor: instructors } : {}),
      },
      {
        "@type": "CourseInstance",
        courseMode: "blended",
        ...(workload ? { courseWorkload: workload } : {}),
        location: {
          "@type": "Place",
          name: "Kakinada & Partner Classrooms",
          address: {
            "@type": "PostalAddress",
            addressLocality: "Kakinada",
            addressRegion: "Andhra Pradesh",
            addressCountry: "IN",
          },
        },
        ...(instructors.length > 0 ? { instructor: instructors } : {}),
      },
    ],
  };
}
