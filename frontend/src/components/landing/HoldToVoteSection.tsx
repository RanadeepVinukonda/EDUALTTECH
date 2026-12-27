"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ArrowForward from "@mui/icons-material/ArrowForward";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { Flip } from "gsap/Flip";
import { useAuth } from "@/components/app/AuthProvider";
import { api, apiPost, ApiError } from "@/lib/api";
import { notifyError, notifySuccess } from "@/lib/notify";
import { ensureGsapRuntime } from "@/lib/gsapRuntime";
import type { ActivePollResponse, CoursePollItem, PollOptionItem } from "@/lib/types";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const HOLD_DURATION_SEC = 0.36;

const DEFAULT_POLL: CoursePollItem = {
  id: "default-community-poll",
  title: "Which cohort should we open next?",
  description:
    "Press and hold any skill banner to cast your vote. Once an Admin poll is published, live community tallies and banners sync here automatically.",
  status: "OPEN",
  startDate: null,
  endDate: null,
  allowVoteChange: true,
  hideResultsUntilClosed: false,
  createdAt: "",
  updatedAt: "",
  options: [
    {
      id: "default-ai-agents",
      pollId: "default-community-poll",
      title: "Applied AI & Autonomous Agents",
      description: "Build tool-using AI systems, RAG pipelines, and full-stack agent workflows.",
      category: "Technology",
      imageUrl: "/media/courses/applied-ai.jpg",
      votes: 42,
    },
    {
      id: "default-dance",
      pollId: "default-community-poll",
      title: "Classical & Contemporary Dance",
      description: "Studio rhythm, movement vocabulary, and live stage choreography.",
      category: "Alternate Arts",
      imageUrl: "/media/photos/EAT3.webp",
      votes: 31,
    },
    {
      id: "default-robotics",
      pollId: "default-community-poll",
      title: "Embedded Systems & Robotics",
      description: "Microcontrollers, sensor loops, and hardware prototyping from first principles.",
      category: "Engineering",
      imageUrl: "/media/courses/algorithms-problem-solving.jpg",
      votes: 24,
    },
    {
      id: "default-pottery-guitar",
      pollId: "default-community-poll",
      title: "Wheel Pottery & Acoustic Guitar",
      description: "Hands-on studio craft balancing tactile ceramics and live chord ear training.",
      category: "Creative Studio",
      imageUrl: "/media/courses/python-projects.jpg",
      votes: 19,
    },
  ],
};

interface NormalizedOption extends PollOptionItem {
  safeVotes: number;
  pct: number;
}

interface VoteApiResult {
  votedOptionId: string;
  totalVotes: number;
  options: PollOptionItem[];
}

export default function HoldToVoteSection({
  initialData,
}: {
  initialData?: ActivePollResponse | null;
}) {
  const { user } = useAuth();

  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<Flip.FlipState | null>(null);
  const restoreTlRef = useRef<gsap.core.Timeline | null>(null);

  const [pollData, setPollData] = useState<ActivePollResponse | null>(initialData ?? null);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [defaultVoteId, setDefaultVoteId] = useState<string | null>(null);

  const pendingHoldRef = useRef<{
    cleanup: () => void;
  } | null>(null);

  const activeHoldRef = useRef<{
    optionId: string;
    startX: number;
    startY: number;
    tl: gsap.core.Timeline | null;
    restingHeights: Map<HTMLElement, number>;
    cleanupWindow: () => void;
  } | null>(null);

  const hasLivePoll = Boolean(pollData?.poll && pollData.poll.options.length > 0);
  const poll = hasLivePoll ? pollData!.poll! : DEFAULT_POLL;
  const userVotedOptionId =
    user && hasLivePoll
      ? (pollData?.userVoteOptionId ?? pollData?.userVotedOptionId ?? pollData?.userVotes?.[0] ?? null)
      : defaultVoteId;

  const fetchActivePoll = useCallback(async () => {
    try {
      const res = await api<ActivePollResponse>("/polls/active", {
        method: "GET",
        cache: "no-store",
      });
      setPollData(res);
    } catch {
      // Retain SSR payload or default preview poll
    }
  }, []);

  useEffect(() => {
    fetchActivePoll();
    const onFocus = () => fetchActivePoll();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [fetchActivePoll, user?.id]);

  const resultsHidden = hasLivePoll && Boolean(poll.hideResultsUntilClosed) && user?.role !== "ADMIN";
  const allowVoteChange = poll.allowVoteChange ?? true;
  const voteLocked = Boolean(userVotedOptionId) && !allowVoteChange;

  const normalizedOptions: NormalizedOption[] = useMemo(() => {
    const raw = poll.options.map((opt) => {
      const base = opt.votes ?? opt.voteCount ?? 0;
      const previewBump =
        defaultVoteId === opt.id ? (!hasLivePoll ? 8 : !user ? 1 : 0) : 0;
      return { ...opt, safeVotes: base + previewBump };
    });
    const total = raw.reduce((sum, o) => sum + o.safeVotes, 0);
    const enriched = raw.map((opt) => ({
      ...opt,
      pct: total > 0 ? Math.round((opt.safeVotes / total) * 100) : 0,
    }));
    return resultsHidden ? enriched : enriched.sort((a, b) => b.safeVotes - a.safeVotes);
  }, [defaultVoteId, hasLivePoll, poll, resultsHidden, user]);

  const totalVotes = useMemo(
    () => normalizedOptions.reduce((sum, o) => sum + o.safeVotes, 0),
    [normalizedOptions],
  );

  // Animate rank shifts smoothly with GSAP Flip whenever vote counts reorder rows
  useIsomorphicLayoutEffect(() => {
    if (!flipStateRef.current) return;
    ensureGsapRuntime();
    Flip.from(flipStateRef.current, {
      duration: 0.56,
      ease: "power3.out",
      stagger: 0.035,
      absolute: false,
    });
    flipStateRef.current = null;
  }, [normalizedOptions]);

  const commitVote = useCallback(
    async (optionId: string) => {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([16, 35, 22]);
      }

      const captureFlip = () => {
        if (deckRef.current?.querySelector("[data-hold-row]")) {
          flipStateRef.current = Flip.getState("[data-hold-row]");
        }
      };

      const bg = deckRef.current?.querySelector<HTMLElement>(`[data-hold-row="${optionId}"] [data-bar-bg]`);
      if (bg) {
        gsap.fromTo(
          bg,
          { scale: 1.075 },
          { scale: 1.02, duration: 0.6, ease: "elastic.out(1, 0.55)", overwrite: "auto" },
        );
      }

      if (!hasLivePoll || !user) {
        captureFlip();
        setDefaultVoteId(optionId);
        return;
      }

      if (userVotedOptionId === optionId || voteLocked || submittingId) return;

      setSubmittingId(optionId);

      const prevData = pollData;
      captureFlip();
      setPollData((curr) => {
        if (!curr?.poll) return curr;
        const prevVoteId =
          curr.userVoteOptionId ?? curr.userVotedOptionId ?? curr.userVotes?.[0] ?? null;
        return {
          ...curr,
          userVoteOptionId: optionId,
          userVotedOptionId: optionId,
          userVotes: [optionId],
          poll: {
            ...curr.poll,
            options: curr.poll.options.map((o) => {
              const currentCount = o.votes ?? o.voteCount ?? 0;
              if (o.id === optionId) {
                return { ...o, votes: currentCount + 1, voteCount: currentCount + 1 };
              }
              if (o.id === prevVoteId) {
                const nextCount = Math.max(0, currentCount - 1);
                return { ...o, votes: nextCount, voteCount: nextCount };
              }
              return o;
            }),
          },
        };
      });

      try {
        const res = await apiPost<VoteApiResult>(`/polls/${poll.id}/vote`, { optionId });
        captureFlip();
        setPollData((curr) => {
          if (!curr?.poll) return curr;
          return {
            ...curr,
            userVoteOptionId: res.votedOptionId,
            userVotedOptionId: res.votedOptionId,
            userVotes: [res.votedOptionId],
            poll: {
              ...curr.poll,
              totalVotes: res.totalVotes,
              options: res.options.map((opt) => ({
                ...opt,
                votes: opt.votes ?? opt.voteCount ?? 0,
              })),
            },
          };
        });
        notifySuccess("Vote recorded on the live ballot.");
      } catch (err) {
        setPollData(prevData);
        notifyError(err instanceof ApiError ? err.message : "Could not record your vote.");
      } finally {
        setSubmittingId(null);
      }
    },
    [hasLivePoll, poll, pollData, submittingId, user, userVotedOptionId, voteLocked],
  );

  const resetDeckStylesImmediate = useCallback(() => {
    restoreTlRef.current?.kill();
    restoreTlRef.current = null;

    const listEl = listRef.current;
    if (!listEl) return;

    gsap.killTweensOf(listEl);
    listEl.style.height = "";

    const rows = gsap.utils.toArray<HTMLElement>("[data-hold-row]", listEl);
    const contents = gsap.utils.toArray<HTMLElement>("[data-row-content]", listEl);
    const veils = gsap.utils.toArray<HTMLElement>("[data-dim-veil]", listEl);
    const bgs = gsap.utils.toArray<HTMLElement>("[data-bar-bg]", listEl);
    const lines = gsap.utils.toArray<HTMLElement>("[data-hold-line]", listEl);

    gsap.killTweensOf([...rows, ...contents, ...veils, ...bgs, ...lines]);
    gsap.set(rows, { clearProps: "height,minHeight,paddingTop,paddingBottom,opacity,scale" });
    gsap.set(contents, { clearProps: "opacity,transform" });
    gsap.set(veils, { clearProps: "opacity" });
    gsap.set(lines, { scaleX: 0 });
  }, []);

  const restoreDeckLayout = useCallback(
    (restingHeights: Map<HTMLElement, number>, onSettled?: () => void) => {
      const listEl = listRef.current;
      if (!listEl) {
        onSettled?.();
        return;
      }

      restoreTlRef.current?.kill();
      const rows = gsap.utils.toArray<HTMLElement>("[data-hold-row]", listEl);
      const contents = gsap.utils.toArray<HTMLElement>("[data-row-content]", listEl);
      const veils = gsap.utils.toArray<HTMLElement>("[data-dim-veil]", listEl);
      const bgs = gsap.utils.toArray<HTMLElement>("[data-bar-bg]", listEl);
      const lines = gsap.utils.toArray<HTMLElement>("[data-hold-line]", listEl);

      const naturalTotal = rows.reduce(
        (sum, el) => sum + (restingHeights.get(el) ?? el.offsetHeight),
        0,
      );

      const tl = gsap.timeline({
        onComplete: () => {
          listEl.style.height = "";
          gsap.set(rows, { clearProps: "height,minHeight,paddingTop,paddingBottom,opacity,scale" });
          gsap.set(contents, { clearProps: "opacity,transform" });
          gsap.set(veils, { clearProps: "opacity" });
          restoreTlRef.current = null;
          onSettled?.();
        },
      });

      if (naturalTotal > 0) {
        tl.to(listEl, { height: naturalTotal, duration: 0.28, ease: "power3.out" }, 0);
      }

      rows.forEach((row) => {
        const targetH = restingHeights.get(row);
        const rowVeil = row.querySelector<HTMLElement>("[data-dim-veil]");
        const isAlreadyVoted = Boolean(userVotedOptionId && row.dataset.holdRow === userVotedOptionId);

        tl.to(
          row,
          {
            ...(targetH ? { height: targetH, minHeight: targetH } : {}),
            clearProps: "paddingTop,paddingBottom",
            opacity: 1,
            scale: 1,
            duration: 0.28,
            ease: "power3.out",
          },
          0,
        );

        if (rowVeil) {
          tl.to(rowVeil, { opacity: isAlreadyVoted ? 0.22 : 1, duration: 0.28, ease: "power2.out" }, 0);
        }
      });

      tl.to(contents, { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: "power2.out" }, 0.04)
        .to(bgs, { scale: 1, duration: 0.3, ease: "power2.out" }, 0)
        .to(lines, { scaleX: 0, duration: 0.2, ease: "power2.out" }, 0);

      restoreTlRef.current = tl;
    },
    [userVotedOptionId],
  );

  const settleAfterVote = useCallback(
    (votedOptionId: string, onSettled: () => void) => {
      const listEl = listRef.current;
      if (!listEl) {
        onSettled();
        return;
      }

      restoreTlRef.current?.kill();
      const rows = gsap.utils.toArray<HTMLElement>("[data-hold-row]", listEl);
      const contents = gsap.utils.toArray<HTMLElement>("[data-row-content]", listEl);
      const lines = gsap.utils.toArray<HTMLElement>("[data-hold-line]", listEl);

      const isDesktop = typeof window !== "undefined" && window.innerWidth >= 640;
      const votedTargetH = isDesktop ? 320 : 250;
      const siblingTargetH = isDesktop ? 92 : 84;

      const totalSettledH = rows.reduce(
        (sum, r) => sum + (r.dataset.holdRow === votedOptionId ? votedTargetH : siblingTargetH),
        0,
      );

      const veils = gsap.utils.toArray<HTMLElement>("[data-dim-veil]", listEl);

      const tl = gsap.timeline({
        onComplete: () => {
          listEl.style.height = "";
          gsap.set(rows, { clearProps: "height,minHeight,paddingTop,paddingBottom,opacity,scale" });
          gsap.set(contents, { clearProps: "opacity,transform" });
          gsap.set(lines, { scaleX: 0 });
          restoreTlRef.current = null;
          onSettled();
          if (typeof window !== "undefined") {
            window.requestAnimationFrame(() => {
              gsap.set(veils, { clearProps: "opacity" });
            });
          }
        },
      });

      tl.to(listEl, { height: totalSettledH, duration: 0.26, ease: "power3.out" }, 0);

      rows.forEach((row) => {
        const isVoted = row.dataset.holdRow === votedOptionId;
        const rowVeil = row.querySelector<HTMLElement>("[data-dim-veil]");
        const rowBg = row.querySelector<HTMLElement>("[data-bar-bg]");

        tl.to(
          row,
          {
            height: isVoted ? votedTargetH : siblingTargetH,
            minHeight: isVoted ? votedTargetH : siblingTargetH,
            paddingTop: isVoted ? 32 : 16,
            paddingBottom: isVoted ? 32 : 16,
            opacity: 1,
            scale: 1,
            duration: 0.26,
            ease: "power3.out",
          },
          0,
        );

        if (rowVeil) {
          tl.to(rowVeil, { opacity: isVoted ? 0.22 : 1, duration: 0.24, ease: "power2.out" }, 0);
        }

        if (rowBg) {
          tl.to(rowBg, { scale: isVoted ? 1.03 : 1, duration: 0.28, ease: "power2.out" }, 0);
        }
      });

      tl.to(contents, { opacity: 1, y: 0, scale: 1, duration: 0.2, ease: "power2.out" }, 0.03)
        .to(lines, { scaleX: 0, duration: 0.18, ease: "power2.out" }, 0);

      restoreTlRef.current = tl;
    },
    [],
  );

  const clearPendingHold = useCallback(() => {
    const pending = pendingHoldRef.current;
    if (!pending) return;
    pendingHoldRef.current = null;
    pending.cleanup();
  }, []);

  const cancelHold = useCallback(() => {
    clearPendingHold();
    const active = activeHoldRef.current;
    if (!active) return;
    activeHoldRef.current = null;
    active.cleanupWindow();
    active.tl?.kill();
    setHoldingId(null);
    restoreDeckLayout(active.restingHeights);
  }, [clearPendingHold, restoreDeckLayout]);

  useEffect(() => {
    return () => {
      clearPendingHold();
      const active = activeHoldRef.current;
      if (active) {
        active.cleanupWindow();
        active.tl?.kill();
        activeHoldRef.current = null;
      }
    };
  }, [clearPendingHold]);

  const startHold = (optionId: string, clientX: number, clientY: number) => {
    if (submittingId || voteLocked || userVotedOptionId === optionId) return;
    const listEl = listRef.current;
    if (!listEl) return;

    ensureGsapRuntime();
    if (activeHoldRef.current) {
      activeHoldRef.current.cleanupWindow();
      activeHoldRef.current.tl?.kill();
      activeHoldRef.current = null;
    }
    resetDeckStylesImmediate();

    const rows = gsap.utils.toArray<HTMLElement>("[data-hold-row]", listEl);
    const activeRow = rows.find((el) => el.dataset.holdRow === optionId);
    if (!activeRow) return;

    const line = activeRow.querySelector<HTMLElement>("[data-hold-line]");
    const flash = activeRow.querySelector<HTMLElement>("[data-hold-flash]");
    const successEdge = activeRow.querySelector<HTMLElement>("[data-success-edge]");
    const activeBg = activeRow.querySelector<HTMLElement>("[data-bar-bg]");
    const activeVeil = activeRow.querySelector<HTMLElement>("[data-dim-veil]");
    if (!line) return;

    const restingHeights = new Map<HTMLElement, number>();
    rows.forEach((r) => restingHeights.set(r, r.offsetHeight));

    const totalH = listEl.offsetHeight;
    const siblingRows = rows.filter((el) => el !== activeRow);
    const siblingContents = siblingRows
      .map((el) => el.querySelector<HTMLElement>("[data-row-content]"))
      .filter((el): el is HTMLElement => Boolean(el));
    const siblingVeils = siblingRows
      .map((el) => el.querySelector<HTMLElement>("[data-dim-veil]"))
      .filter((el): el is HTMLElement => Boolean(el));

    const sliverH = siblingRows.length > 0 ? 16 : 0;
    const stageH = Math.max(totalH, 340);
    const maximizedH = Math.max(stageH - siblingRows.length * sliverH, 260);

    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }

    setHoldingId(optionId);

    listEl.style.height = `${totalH}px`;
    rows.forEach((r) => {
      const h = restingHeights.get(r) ?? r.offsetHeight;
      r.style.height = `${h}px`;
      r.style.minHeight = `${h}px`;
    });

    const onWindowRelease = () => cancelHold();
    window.addEventListener("pointerup", onWindowRelease);
    window.addEventListener("pointercancel", onWindowRelease);
    window.addEventListener("scroll", onWindowRelease, { passive: true });
    const cleanupWindow = () => {
      window.removeEventListener("pointerup", onWindowRelease);
      window.removeEventListener("pointercancel", onWindowRelease);
      window.removeEventListener("scroll", onWindowRelease);
    };

    const tl = gsap.timeline({
      onComplete: () => {
        activeHoldRef.current = null;
        cleanupWindow();
        setHoldingId(null);
        if (flash) {
          gsap.fromTo(
            flash,
            { opacity: 0.9, scale: 0.96 },
            { opacity: 0, scale: 1.04, duration: 0.52, ease: "power2.out" },
          );
        }
        if (successEdge) {
          gsap.fromTo(
            successEdge,
            { opacity: 1, scaleX: 0.72 },
            { opacity: 0, scaleX: 1, duration: 0.62, ease: "expo.out" },
          );
        }
        settleAfterVote(optionId, () => {
          void commitVote(optionId);
        });
      },
    });

    if (stageH !== totalH) {
      tl.to(listEl, { height: stageH, duration: 0.28, ease: "power3.out" }, 0);
    }

    // Maximize held skill banner & pop the full-color image out from disabled state
    tl.to(
      activeRow,
      {
        height: maximizedH,
        minHeight: maximizedH,
        paddingTop: 32,
        paddingBottom: 32,
        duration: 0.28,
        ease: "power3.out",
      },
      0,
    );

    if (activeVeil) {
      tl.to(activeVeil, { opacity: 0.08, duration: 0.28, ease: "power2.out" }, 0);
    }

    if (activeBg) {
      tl.to(
        activeBg,
        { scale: 1.08, duration: HOLD_DURATION_SEC, ease: "power1.inOut", overwrite: "auto" },
        0,
      );
    }

    // Fade all other track names out & collapse sibling strips
    if (siblingContents.length) {
      tl.to(
        siblingContents,
        { opacity: 0, y: -10, scale: 0.97, duration: 0.16, stagger: 0.01, ease: "power2.out" },
        0,
      );
    }

    if (siblingVeils.length) {
      tl.to(siblingVeils, { opacity: 0.96, duration: 0.18, ease: "power2.out" }, 0);
    }

    if (siblingRows.length) {
      tl.to(
        siblingRows,
        {
          height: sliverH,
          minHeight: sliverH,
          paddingTop: 0,
          paddingBottom: 0,
          opacity: 0.25,
          duration: 0.28,
          ease: "power3.out",
        },
        0,
      );
    }

    // Tactile crisp white edge progress laser along the held banner
    tl.fromTo(
      line,
      { scaleX: 0 },
      { scaleX: 1, duration: HOLD_DURATION_SEC, ease: "power1.inOut" },
      0,
    );

    activeHoldRef.current = {
      optionId,
      startX: clientX,
      startY: clientY,
      tl,
      restingHeights,
      cleanupWindow,
    };
  };

  const scheduleHold = (optionId: string, clientX: number, clientY: number, pointerType: string) => {
    if (submittingId || voteLocked || userVotedOptionId === optionId) return;
    clearPendingHold();

    // Give touch scrolling a brief movement/scroll grace window before locking row heights
    const delayMs = pointerType === "mouse" ? 35 : 150;
    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - clientX, ev.clientY - clientY) > 6) {
        clearPendingHold();
      }
    };
    const onTouchMove = (ev: TouchEvent) => {
      const touch = ev.touches[0];
      if (!touch) return;
      if (Math.hypot(touch.clientX - clientX, touch.clientY - clientY) > 6) {
        clearPendingHold();
      }
    };
    const onScrollOrUp = () => clearPendingHold();

    const timer = window.setTimeout(() => {
      clearPendingHold();
      startHold(optionId, clientX, clientY);
    }, delayMs);

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", onScrollOrUp, { passive: true });
    window.addEventListener("pointerup", onScrollOrUp, { passive: true });
    window.addEventListener("pointercancel", onScrollOrUp, { passive: true });

    pendingHoldRef.current = {
      cleanup: () => {
        window.clearTimeout(timer);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("scroll", onScrollOrUp);
        window.removeEventListener("pointerup", onScrollOrUp);
        window.removeEventListener("pointercancel", onScrollOrUp);
      },
    };
  };

  const handlePointerMove = (clientX: number, clientY: number) => {
    const active = activeHoldRef.current;
    if (!active) return;
    if (Math.abs(clientX - active.startX) > 7 || Math.abs(clientY - active.startY) > 7) {
      cancelHold();
    }
  };

  // Unified Voting Block Scroll Choreography (zero continuous idle GPU loops)
  useIsomorphicLayoutEffect(() => {
    const section = sectionRef.current;
    const heading = headingRef.current;
    const deck = deckRef.current;
    if (!section || !heading || !deck) return;

    ensureGsapRuntime();

    let split: SplitText | null = null;

    const ctx = gsap.context(() => {
      // 1. Clean SplitText Headline Reveal
      split = SplitText.create(heading, {
        type: "words",
        mask: "words",
        autoSplit: true,
        onSplit(self) {
          return gsap.from(self.words, {
            yPercent: 110,
            autoAlpha: 0,
            duration: 0.72,
            stagger: 0.045,
            ease: "expo.out",
            onComplete: () => self.revert(),
            scrollTrigger: {
              trigger: heading,
              start: "top 86%",
              once: true,
            },
          });
        },
      });

      // 2. Staggered Skill Banner Reveal
      const rows = gsap.utils.toArray<HTMLElement>("[data-hold-row]", deck);
      if (rows.length) {
        gsap.fromTo(
          rows,
          { y: 24, autoAlpha: 0 },
          {
            y: 0,
            autoAlpha: 1,
            duration: 0.58,
            stagger: 0.075,
            ease: "expo.out",
            clearProps: "transform,opacity,visibility",
            scrollTrigger: {
              trigger: deck,
              start: "top 84%",
              once: true,
            },
          },
        );
      }

      // 3. Scroll-driven Horizontal Share Sweep (GPU scaleX + clearProps handoff)
      const shareBars = gsap.utils.toArray<HTMLElement>("[data-share-sweep]", deck);
      if (shareBars.length) {
        gsap.from(shareBars, {
          scaleX: 0,
          duration: 0.88,
          stagger: 0.08,
          ease: "expo.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: deck,
            start: "top 82%",
            once: true,
          },
        });
      }
    }, sectionRef);

    return () => {
      split?.revert();
      ctx.revert();
    };
  }, [normalizedOptions.length]);

  return (
    <section
      ref={sectionRef}
      id="course-polling"
      aria-labelledby="hold-vote-heading"
      className="border-b border-rule bg-paper py-20 text-ink sm:py-28"
    >
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        {/* Clean Centered Editorial Header — Single Focused Section */}
        <div className="mx-auto max-w-2xl text-center">
          <h2
            ref={headingRef}
            id="hold-vote-heading"
            style={{ textWrap: "wrap" }}
            className="mx-auto max-w-[18ch] font-display text-section font-semibold leading-[1.04] tracking-tight text-ink-900"
          >
            {poll.title}
          </h2>

          <p className="mx-auto mt-4 max-w-[52ch] text-base leading-relaxed text-ink-2">
            {poll.description}
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-ink-2 sm:text-sm">
            <span>
              <strong className="font-mono font-semibold tabular-nums text-ink-900">
                {resultsHidden ? "Hidden until close" : totalVotes}
              </strong>{" "}
              {!resultsHidden && (totalVotes === 1 ? "vote" : "votes")}
              {!hasLivePoll && !resultsHidden && " (sample)"}
            </span>
            <span className="text-muted">·</span>
            <span>
              {voteLocked
                ? "Vote locked per learner"
                : allowVoteChange
                  ? "Hold any track to vote or switch"
                  : "Single locked ballot"}
            </span>
            {user ? (
              <>
                <span className="text-muted">·</span>
                <Link
                  href="/dashboard/community"
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4 transition-colors hover:text-brand-800"
                >
                  <span>Pitch a skill in Community</span>
                  <ArrowForward fontSize="inherit" aria-hidden />
                </Link>
              </>
            ) : (
              <>
                <span className="text-muted">·</span>
                <span className="font-medium text-ink-2">
                  Hold to test-vote interactively
                </span>
              </>
            )}
            {user?.role === "ADMIN" && (
              <>
                <span className="text-muted">·</span>
                <Link
                  href="/dashboard/admin/polls"
                  className="font-semibold text-ink-2 transition-colors hover:text-ink-900"
                >
                  Manage in Admin &rarr;
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Single Kinetic Touch & Hold Voting Block */}
        <div ref={deckRef} className="mt-10 sm:mt-12">
          <div className="mb-3 flex items-center justify-between text-xs text-muted">
            <span>Press and hold any skill banner to charge your vote</span>
            {!resultsHidden && <span className="font-mono tabular-nums">Share / Votes</span>}
          </div>

          <div
            ref={listRef}
            className="touch-pan-y select-none divide-y divide-paper/15 overflow-hidden rounded-lg border border-rule bg-ink-950"
            role="list"
            aria-label="Course proposals"
          >
            {normalizedOptions.map((opt) => {
              const isUserVote = userVotedOptionId === opt.id;
              const isHolding = holdingId === opt.id;
              const isSubmitting = submittingId === opt.id;
              const disabledByLock = voteLocked && !isUserVote;

              return (
                <div
                  key={opt.id}
                  role="listitem"
                  data-hold-row={opt.id}
                  data-flip-id={opt.id}
                  style={{ WebkitTouchCallout: "none" }}
                  onPointerDown={(e) => {
                    if (e.button !== 0 && e.pointerType === "mouse") return;
                    scheduleHold(opt.id, e.clientX, e.clientY, e.pointerType);
                  }}
                  onPointerMove={(e) => handlePointerMove(e.clientX, e.clientY)}
                  onPointerUp={cancelHold}
                  onPointerCancel={cancelHold}
                  onPointerLeave={cancelHold}
                  onContextMenu={(e) => e.preventDefault()}
                  tabIndex={disabledByLock ? -1 : 0}
                  aria-roledescription="Hold button"
                  aria-label={`Hold to vote for ${opt.title}. ${
                    resultsHidden ? "" : `${opt.pct}% (${opt.safeVotes} votes).`
                  }`}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
                      e.preventDefault();
                      startHold(opt.id, 0, 0);
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      cancelHold();
                    }
                  }}
                  className={`group relative flex touch-pan-y select-none flex-col justify-center overflow-hidden px-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:px-7 ${
                    isUserVote
                      ? "min-h-[250px] py-8 sm:min-h-[320px] sm:py-8"
                      : userVotedOptionId
                        ? "min-h-[84px] py-4 sm:min-h-[92px] sm:py-4"
                        : "min-h-[116px] py-6 sm:min-h-[132px] sm:py-7"
                  } ${disabledByLock ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                >
                  {/* Full-Bleed Skill Background Media Layer — stays muted via GPU veil until held or voted */}
                  {opt.imageUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      data-bar-bg
                      src={opt.imageUrl}
                      alt=""
                      loading="lazy"
                      className={`pointer-events-none absolute inset-0 h-full w-full object-cover object-center transition-opacity duration-300 ${
                        isHolding || isUserVote
                          ? "grayscale-0 opacity-100"
                          : "grayscale opacity-45"
                      }`}
                    />
                  ) : (
                    <div
                      data-bar-bg
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-0 transition-opacity duration-500 bg-[linear-gradient(110deg,#0D1B2A_0%,#1B263B_60%,#253652_100%)] ${
                        isHolding || isUserVote ? "opacity-100" : "opacity-60"
                      }`}
                    />
                  )}

                  {/* Neutral Dark Disabled Veil — stays open on voted showcase, dissolves on hold */}
                  <div
                    data-dim-veil
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(13,27,42,0.92)_0%,rgba(13,27,42,0.8)_55%,rgba(13,27,42,0.65)_100%)] transition-opacity duration-300 ${
                      isUserVote && !isHolding ? "opacity-[0.22]" : "opacity-100"
                    }`}
                  />

                  {/* Subtle Contrast Legibility Edge Layer (kept lightweight during photo maximize) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(13,27,42,0.08)_0%,rgba(13,27,42,0.52)_100%)]"
                  />

                  {/* Crisp Share Hairline Along Bottom Rule (subtle emerald accent on voted option) */}
                  {!resultsHidden && opt.pct > 0 && (
                    <div
                      data-share-sweep
                      aria-hidden="true"
                      style={{ transform: `scaleX(${opt.pct / 100})` }}
                      className={`pointer-events-none absolute inset-x-0 bottom-0 h-[2px] origin-left transition-all duration-500 ${
                        isUserVote
                          ? "bg-brand-400 shadow-[0_0_10px_rgba(16,185,129,0.55)]"
                          : "bg-paper/40"
                      }`}
                    />
                  )}

                  {/* Crisp White Charge Laser Along Bottom Edge During Hold */}
                  <div
                    data-hold-line
                    aria-hidden="true"
                    style={{ transform: "scaleX(0)" }}
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left bg-paper"
                  />

                  {/* Emerald-Hinted Success Shimmer & Edge Glow On Vote Completion */}
                  <div
                    data-hold-flash
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,rgba(16,185,129,0.28)_0%,rgba(255,255,255,0.16)_48%,transparent_80%)] opacity-0"
                  />
                  <div
                    data-success-edge
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-brand-400 opacity-0 shadow-[0_0_16px_rgba(16,185,129,0.85)]"
                  />

                  {/* Foreground Row — Skill Copy & Share Tallies (sibling names fade out while holding) */}
                  <div
                    data-row-content
                    className="relative z-10 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 transition-transform duration-200 group-hover:translate-x-1.5">
                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h3 className="font-display text-lg font-semibold leading-snug text-paper drop-shadow-sm sm:text-2xl">
                          {opt.title}
                        </h3>
                        {opt.category && (
                          <span className="text-xs font-medium text-paper/75 drop-shadow-sm">
                            {opt.category}
                          </span>
                        )}
                      </div>

                      {opt.description && (
                        <p className="mt-1.5 max-w-[54ch] text-xs leading-relaxed text-paper/85 drop-shadow-sm sm:text-sm">
                          {opt.description}
                        </p>
                      )}
                    </div>

                    {/* Right Side: Tabular Share Tallies (no Hold / Voted pills) */}
                    {(!resultsHidden || isSubmitting) && (
                      <div className="flex shrink-0 items-center gap-4">
                        {isSubmitting && (
                          <span className="text-xs font-medium text-paper/80">
                            Syncing...
                          </span>
                        )}
                        {!resultsHidden && (
                          <div className="min-w-[60px] text-right font-mono tabular-nums drop-shadow-sm sm:min-w-[68px]">
                            <span
                              className={`text-base font-bold sm:text-xl ${
                                isUserVote ? "text-brand-300" : "text-paper"
                              }`}
                            >
                              {opt.pct}%
                            </span>
                            <span className="block text-[11px] text-paper/75">
                              {opt.safeVotes} {opt.safeVotes === 1 ? "vote" : "votes"}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
