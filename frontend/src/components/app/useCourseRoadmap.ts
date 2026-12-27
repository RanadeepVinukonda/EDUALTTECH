"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet, peekApiCache, setApiCache } from "@/lib/api";
import { describeError, errorCode } from "@/lib/errors";
import type { CourseDetailResponse, Roadmap } from "@/lib/app-types";

export interface CourseRoadmapState {
  detail: CourseDetailResponse | null;
  roadmap: Roadmap | null;
  completed: Set<string>;
  loading: boolean;
  error: string | null;
  code: string | null;
  reload: () => Promise<void>;
  markCompletedOptimistic: (lessonId: string) => void;
}

/**
 * Shared loader for the enrolled-course detail + authoritative roadmap.
 * Hydrates instantly from the client SWR cache when switching tabs and
 * silently revalidates in the background.
 */
export function useCourseRoadmap(slug: string): CourseRoadmapState {
  const initialDetail = peekApiCache<CourseDetailResponse>(`/courses/${slug}`) ?? null;
  const initialRoadmap = initialDetail
    ? (peekApiCache<Roadmap>(`/courses/${initialDetail.course.id}/roadmap`) ?? null)
    : null;

  const [detail, setDetail] = useState<CourseDetailResponse | null>(initialDetail);
  const [roadmap, setRoadmap] = useState<Roadmap | null>(initialRoadmap);
  const [completed, setCompleted] = useState<Set<string>>(
    () => new Set(initialRoadmap?.completedLessonIds ?? []),
  );
  const [loading, setLoading] = useState(!(initialDetail && (!initialDetail.access.canRead || initialRoadmap)));
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const hasWarmDataRef = useRef(Boolean(initialDetail && (!initialDetail.access.canRead || initialRoadmap)));

  const reload = useCallback(async () => {
    if (!hasWarmDataRef.current) setLoading(true);
    setError(null);
    setCode(null);
    try {
      const d = await apiGet<CourseDetailResponse>(`/courses/${slug}`);
      setDetail(d);
      if (d.access.canRead) {
        const rm = await apiGet<Roadmap>(`/courses/${d.course.id}/roadmap`);
        setRoadmap(rm);
        setCompleted(new Set(rm.completedLessonIds));
      } else {
        setRoadmap(null);
      }
      hasWarmDataRef.current = true;
    } catch (err) {
      if (!hasWarmDataRef.current) {
        setError(describeError(err, "Could not load this course."));
        setCode(errorCode(err));
      }
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    const cachedDetail = peekApiCache<CourseDetailResponse>(`/courses/${slug}`) ?? null;
    const cachedRoadmap = cachedDetail
      ? (peekApiCache<Roadmap>(`/courses/${cachedDetail.course.id}/roadmap`) ?? null)
      : null;
    if (cachedDetail && (!cachedDetail.access.canRead || cachedRoadmap)) {
      setDetail(cachedDetail);
      setRoadmap(cachedRoadmap);
      setCompleted(new Set(cachedRoadmap?.completedLessonIds ?? []));
      setLoading(false);
      hasWarmDataRef.current = true;
    } else {
      hasWarmDataRef.current = false;
    }
    void reload();
  }, [slug, reload]);

  const markCompletedOptimistic = useCallback((lessonId: string) => {
    setCompleted((prev) => {
      if (prev.has(lessonId)) return prev;
      const next = new Set(prev);
      next.add(lessonId);
      return next;
    });
    setRoadmap((prev) => {
      if (!prev) return prev;
      const completedLessonIds = prev.completedLessonIds.includes(lessonId)
        ? prev.completedLessonIds
        : [...prev.completedLessonIds, lessonId];
      const nextRoadmap = { ...prev, completedLessonIds };
      if (detail?.course.id) {
        setApiCache(`/courses/${detail.course.id}/roadmap`, nextRoadmap);
      }
      return nextRoadmap;
    });
  }, [detail?.course.id]);

  return { detail, roadmap, completed, loading, error, code, reload, markCompletedOptimistic };
}
