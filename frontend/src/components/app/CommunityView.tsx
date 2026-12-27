"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import HowToVote from "@mui/icons-material/HowToVote";
import EmojiEvents from "@mui/icons-material/EmojiEvents";
import { apiGet } from "@/lib/api";
import type { CoursePollItem } from "@/lib/types";
import CommunityCoursePoll from "@/components/landing/CommunityCoursePoll";

export default function CommunityView() {
  const [pastPolls, setPastPolls] = useState<CoursePollItem[]>([]);

  const loadHistory = useCallback(async () => {
    try {
      const historyRes = await apiGet<{ polls: CoursePollItem[] }>("/polls/history");
      setPastPolls(historyRes.polls ?? []);
    } catch {
      setPastPolls([]);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      {/* Community Header */}
      <header className="rounded-3xl border border-rule bg-white p-6 shadow-elev1 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-brand-700">
              <HowToVote sx={{ fontSize: 14 }} aria-hidden />
              <span>Community Voting · Open to All Members</span>
            </div>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Vote on what runs next.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2 sm:text-base">
              Cast your verified community ballot on active polls created by the admin team. Top-voted topics turn into live mentored courses.
            </p>
          </div>
          <Link
            href="/dashboard/courses"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-rule bg-paper px-4 text-xs font-semibold text-ink transition hover:border-brand-300 hover:text-brand-700 sm:text-sm"
          >
            Browse live courses
            <ArrowForward sx={{ fontSize: 15 }} aria-hidden />
          </Link>
        </div>
      </header>

      {/* Active Admin Poll (Voting Focus) */}
      <section aria-labelledby="community-voting-heading">
        <CommunityCoursePoll embedded />
      </section>

      {/* Past Poll Winners */}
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
            Winning topics selected by member voting in closed cycles.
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
                  Once an active poll closes, the winning topic will appear here.
                </p>
              </div>
            </div>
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
                        <p className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-brand-700">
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
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-800"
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
