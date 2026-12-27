"use client";

import Link from "next/link";
import CheckCircle from "@mui/icons-material/CheckCircle";
import CourseCard from "@/components/landing/CourseCard";
import CourseCardLive from "@/components/landing/CourseCardLive";
import type { CourseListItem } from "@/lib/types";

interface ExploreCoursesEmptyStateProps {
  mode: "seeker" | "mentor";
  courses: CourseListItem[];
}

export default function ExploreCoursesEmptyState({ mode, courses }: ExploreCoursesEmptyStateProps) {
  const isMentor = mode === "mentor";
  const items = courses.slice(0, 3);

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-rule bg-white p-6 shadow-elev1 sm:p-8">
        <h3 className="font-display text-xl font-bold text-ink sm:text-2xl">
          {isMentor ? "Ready to teach? Explore courses to mentor." : "Ready to start? Explore our courses."}
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-2">
          {isMentor
            ? "Pick a course across Technology or Alternate Skills, review the curriculum, and apply to mentor live learners."
            : "Pick a course across Technology or Alternate Skills, choose your mentor, and begin guided 1-on-1 learning."}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href={isMentor ? "/dashboard/mentor/apply" : "/dashboard/courses"}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <CheckCircle sx={{ fontSize: 17 }} />
            {isMentor ? "Apply to mentor" : "Explore courses"}
          </Link>
          <Link
            href={isMentor ? "/dashboard/courses" : "/resources"}
            className="inline-flex h-11 items-center rounded-xl border border-rule bg-white px-5 text-sm font-semibold text-ink hover:bg-paper-2"
          >
            {isMentor ? "Browse all courses" : "Read free resources"}
          </Link>
        </div>
      </div>

      {items.length > 0 && (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <li key={c.id} className="min-w-0">
              {isMentor ? (
                <CourseCard
                  course={c}
                  href={`/courses/${c.slug}`}
                  viewLabel="View & apply"
                />
              ) : (
                <CourseCardLive course={c} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
