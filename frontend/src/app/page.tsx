import type { Metadata } from "next";
import HomeAuthRedirect from "@/components/layout/HomeAuthRedirect";
import Hero from "@/components/landing/Hero";
import PartnerStrip from "@/components/landing/PartnerStrip";
import CourseTrackFlipSection from "@/components/landing/CourseTrackFlipSection";
import SchoolCurriculumSection from "@/components/landing/SchoolCurriculumSection";
import HoldToVoteSection from "@/components/landing/HoldToVoteSection";
import DualRoleSection from "@/components/landing/DualRoleSection";
import HomeResourcesSection from "@/components/landing/HomeResourcesSection";
import HomeMentorshipSection from "@/components/landing/HomeMentorshipSection";
import { publicFetch } from "@/lib/server-api";
import { CORE_KEYWORDS, buildPageMetadata, mergeKeywords } from "@/lib/seo";
import type { ActivePollResponse, CourseListItem, OrganizationItem, ResourceArticleCard } from "@/lib/types";

interface CoursesCatalogResponse {
  items: CourseListItem[];
}

export const metadata: Metadata = buildPageMetadata({
  title: "EduAltTech — Best AI Classes in Kakinada & Online | Practical Skill Courses",
  description:
    "Join EduAltTech for the best AI classes in Kakinada and online, mentor-led practical skill courses across technology and creative arts, dedicated school curriculum programs, and free open learning resources. Powered by Setsuzoku.",
  path: "/",
  absoluteTitle: true,
  keywords: mergeKeywords(CORE_KEYWORDS, [
    "best AI classes",
    "AI & software engineering courses",
    "creative arts classes Kakinada",
    "school curriculum program",
    "free open notes",
  ]),
});

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [initialPoll, eduCatalog, altCatalog, orgsData, featuredResources] = await Promise.all([
    publicFetch<ActivePollResponse>("/polls/active", {}, 0),
    publicFetch<CoursesCatalogResponse>("/courses?type=EDUCATION&sort=newest&limit=4", {}, 0),
    publicFetch<CoursesCatalogResponse>("/courses?type=ALTERNATIVE_EDUCATION&sort=newest&limit=4", {}, 0),
    publicFetch<{ items: OrganizationItem[] }>("/cms/public/organizations", {}, 60),
    publicFetch<{ featured: ResourceArticleCard[] }>("/resources/featured", {}, 60),
  ]);

  return (
    <main className="min-h-screen bg-paper">
      <HomeAuthRedirect />
      <Hero />
      <PartnerStrip scroll showAll items={orgsData?.items} className="bg-paper" />
      <CourseTrackFlipSection
        educationCourses={eduCatalog?.items}
        alternateCourses={altCatalog?.items}
      />
      <SchoolCurriculumSection />
      <HoldToVoteSection initialData={initialPoll} />
      <DualRoleSection />
      <HomeResourcesSection articles={featuredResources?.featured} />
      <HomeMentorshipSection />
    </main>
  );
}
