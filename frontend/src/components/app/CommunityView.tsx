"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import HowToVote from "@mui/icons-material/HowToVote";
import EmojiEvents from "@mui/icons-material/EmojiEvents";
import MenuBook from "@mui/icons-material/MenuBook";
import Handshake from "@mui/icons-material/Handshake";
import AutoAwesome from "@mui/icons-material/AutoAwesome";
import { apiGet } from "@/lib/api";
import type { CourseListItem, CoursePollItem, CourseType, ResourceArticleCard } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import CommunityCoursePoll from "@/components/landing/CommunityCoursePoll";
import CourseCardLive from "@/components/landing/CourseCardLive";
import Skeleton from "@/components/ui/Skeleton";
import ErrorState from "@/components/ui/ErrorState";
import { cn } from "@/lib/cn";

type TrackFilter = "ALL" | CourseType;

const TRACK_FILTERS: { id: TrackFilter; label: string }[] = [
  { id: "ALL", label: "All tracks" },
  { id: "EDUCATION", label: "Tech & Pro" },
  { id: "ALTERNATIVE_EDUCATION", label: "Alternate arts" },
];

function profileKeywords(user: ReturnType<typeof useAuth>["user"]): string[] {
  if (!user) return [];
  const raw = [user.interests, user.skills, user.targetRole, user.learningGoals, user.fieldOfStudy]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return Array.from(
    new Set(
      raw
        .split(/[\s,;/|]+/)
        .map((w) => w.trim())
        .filter((w) => w.length >= 3),
    ),
  );
}

function scoreCourseForUser(course: CourseListItem, keywords: string[]): number {
  if (keywords.length === 0) return 0;
  const haystack = `${course.title} ${course.description} ${course.category} ${course.domain} ${course.tags.join(" ")}`.toLowerCase();
  let score = 0;
  for (const kw of keywords) {
    if (haystack.includes(kw)) score += 1;
  }
  return score;
}

export default function CommunityView() {
  const { user, memberships } = useAuth();
  const [track, setTrack] = useState<TrackFilter>("ALL");
  const [courses, setCourses] = useState<CourseListItem[] | null>(null);
  const [featuredResources, setFeaturedResources] = useState<ResourceArticleCard[]>([]);
  const [pastPolls, setPastPolls] = useState<CoursePollItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [courseRes, resourceRes, historyRes] = await Promise.all([
        apiGet<{ items: CourseListItem[] }>("/courses", { limit: 24, sort: "newest" }),
        apiGet<{ featured: ResourceArticleCard[] }>("/resources/featured").catch(() => ({ featured: [] })),
        apiGet<{ polls: CoursePollItem[] }>("/polls/history").catch(() => ({ polls: [] })),
      ]);
      setCourses(courseRes.items);
      setFeaturedResources(resourceRes.featured);
      setPastPolls(historyRes.polls);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load community recommendations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const keywords = useMemo(() => profileKeywords(user), [user]);

  const recommended = useMemo(() => {
    if (!courses) return [];
    const byTrack = track === "ALL" ? courses : courses.filter((c) => c.type === track);
    const notEnrolledFirst = byTrack
      .map((c) => ({
        course: c,
        enrolled: memberships.has(c.slug),
        matchScore: scoreCourseForUser(c, keywords),
      }))
      .sort((a, b) => {
        if (a.enrolled !== b.enrolled) return a.enrolled ? 1 : -1;
        return b.matchScore - a.matchScore;
      });
    return notEnrolledFirst.slice(0, 6);
  }, [courses, track, memberships, keywords]);

  return (
    <div className="mx-auto max-w-6xl space-y-12">
      {/* Community Header */}
      <header className="rounded-3xl border border-rule bg-white p-6 shadow-elev1 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#025926]">
              <HowToVote sx={{ fontSize: 14 }} aria-hidden />
              <span>Learner &amp; Mentor Community</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl lg:text-4xl">
              Vote, pitch, and discover what&apos;s next.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2 sm:text-base">
              Shape upcoming courses with your verified vote, suggest new skills across tech and creative arts, and explore tailored recommendations.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Link
              href="/dashboard/courses"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#025926] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800"
            >
              Browse catalog
              <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
            </Link>
            <Link
              href="/dashboard/mentor/apply"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-rule bg-white px-4 text-sm font-semibold text-ink shadow-2xs transition hover:bg-paper-2"
            >
              <Handshake sx={{ fontSize: 16 }} aria-hidden />
              Apply to mentor
            </Link>
          </div>
        </div>
      </header>

      {/* 1. Active Community Course Poll & Suggestions */}
      <section aria-labelledby="community-voting-heading">
        <div className="mb-5">
          <h2 id="community-voting-heading" className="font-display text-2xl font-semibold text-ink">
            Community course voting
          </h2>
          <p className="mt-1 text-sm text-muted">
            One verified vote per member. Winning proposals are developed into mentor-led courses.
          </p>
        </div>
        <CommunityCoursePoll embedded />
      </section>

      {/* 2. Course Recommendations */}
      <section aria-labelledby="community-recs-heading" className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-[#025926]">
              <AutoAwesome sx={{ fontSize: 14 }} aria-hidden />
              <span>{keywords.length > 0 ? "Personalized & Community Picks" : "Community Picks"}</span>
            </div>
            <h2 id="community-recs-heading" className="mt-1 font-display text-2xl font-semibold text-ink">
              Recommended courses
            </h2>
            <p className="mt-1 text-sm text-muted">
              {keywords.length > 0
                ? "Ranked from your learning profile interests alongside the latest dual-track cohorts."
                : "Update your learning profile to personalize picks, or browse across both tracks."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Filter recommendations by track" className="inline-flex rounded-xl border border-rule bg-paper p-1">
              {TRACK_FILTERS.map((t) => {
                const active = track === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTrack(t.id)}
                    className={cn(
                      "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                      active ? "bg-[#025926] text-white shadow-xs" : "text-ink-2 hover:text-ink",
                    )}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
            {keywords.length === 0 && (
              <Link
                href="/dashboard/profile"
                className="text-xs font-semibold text-[#025926] underline-offset-4 hover:underline"
              >
                Set interests
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="overflow-hidden rounded-2xl border border-rule bg-white">
                <Skeleton className="aspect-[16/10] w-full rounded-none" />
                <div className="space-y-3 p-5">
                  <Skeleton className="h-5 w-3/4" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : recommended.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-rule bg-white p-8 text-center">
            <p className="text-sm text-muted">No courses match that track filter yet.</p>
          </div>
        ) : (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map(({ course, matchScore }) => (
              <li key={course.id} className="min-w-0 space-y-2">
                <CourseCardLive course={course} />
                {matchScore > 0 && (
                  <p className="px-1 text-xs font-medium text-[#025926]">
                    Matches your profile interests
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Open Resource Guides */}
      {featuredResources.length > 0 && (
        <section aria-labelledby="community-guides-heading" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="community-guides-heading" className="font-display text-2xl font-semibold text-ink">
                Recommended free guides
              </h2>
              <p className="mt-1 text-sm text-muted">
                Self-paced tutorials open to everyone in the EduAltTech library.
              </p>
            </div>
            <Link
              href="/resources"
              className="text-sm font-semibold text-[#025926] underline-offset-4 hover:underline"
            >
              Browse all resources
            </Link>
          </div>

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featuredResources.slice(0, 3).map((article) => (
              <li key={article.id}>
                <Link
                  href={`/resources/${article.slug}`}
                  className="group flex h-full flex-col justify-between rounded-2xl border border-rule bg-white p-5 shadow-2xs transition hover:border-brand-300 hover:shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="inline-flex items-center gap-1 font-medium text-[#025926]">
                        <MenuBook sx={{ fontSize: 14 }} aria-hidden />
                        {article.category?.name ?? "Guide"}
                      </span>
                      <span>{article.estimatedMinutes} min read</span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-semibold text-ink group-hover:text-[#025926]">
                      {article.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-2">
                      {article.description}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#025926]">
                    Read tutorial
                    <ArrowForward sx={{ fontSize: 13 }} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 4. Past Poll Winners */}
      <section aria-labelledby="past-polls-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">
              Trophy Shelf · Past Cycles
            </p>
            <h2 id="past-polls-heading" className="mt-1 font-display text-2xl font-semibold text-ink">
              Past poll winners
            </h2>
          </div>
          <p className="max-w-md text-sm text-muted">
            Proposals voted by the community in previous rounds.
          </p>
        </div>

        {pastPolls.length === 0 ? (
          <div className="flex flex-col gap-4 rounded-2xl border border-rule bg-white p-6 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-800">
                <EmojiEvents fontSize="small" aria-hidden />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-ink">
                  First community cycle in progress
                </h3>
                <p className="mt-1 text-sm text-ink-2">
                  Once the active ballot closes, winning proposals and launched courses will appear here.
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/courses"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#025926] px-4 text-xs font-semibold text-white transition hover:bg-brand-800"
            >
              Explore live courses
              <ArrowForward sx={{ fontSize: 14 }} aria-hidden />
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {pastPolls.map((poll) => {
              const totalVotes = poll.options.reduce((acc, o) => acc + o.votes, 0);
              const winner = poll.options.find((o) => o.isWinningOption) || poll.options[0];
              return (
                <div key={poll.id} className="rounded-2xl border border-rule bg-white p-6 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
                    <div>
                      <span className="rounded-full border border-rule bg-paper-2 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider text-muted">
                        Closed poll
                      </span>
                      <h3 className="mt-2 font-display text-lg font-semibold text-ink">{poll.title}</h3>
                    </div>
                    <span className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 font-mono text-xs font-semibold text-brand-800">
                      {totalVotes.toLocaleString()} votes
                    </span>
                  </div>
                  {winner && (
                    <div className="mt-4 flex flex-col justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50/60 p-4 sm:flex-row sm:items-center">
                      <div>
                        <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[#025926]">
                          Winning proposal
                        </p>
                        <p className="mt-1 font-display text-base font-semibold text-ink">{winner.title}</p>
                        {winner.description && (
                          <p className="mt-0.5 text-xs leading-relaxed text-ink-2">{winner.description}</p>
                        )}
                      </div>
                      {winner.convertedCourseId && (
                        <Link
                          href="/dashboard/courses"
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#025926] px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-800"
                        >
                          View course
                          <ArrowForward sx={{ fontSize: 14 }} aria-hidden />
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
