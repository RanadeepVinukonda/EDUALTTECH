"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { describeError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { buttonClass } from "@/components/ui/Button";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import { AdminHeader, Panel } from "@/components/app/admin/admin-ui";

interface ReviewItem {
  id: string;
  status: string;
  submittedAt: string;
  submittedBy: { firstName: string; lastName: string; email: string };
  courseVersion: {
    versionNumber: number;
    course: { id: string; slug: string; title: string; category: string; lifecycleStatus: string };
  };
  _count: { comments: number };
}

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setError(null);
    try {
      const res = await apiGet<{ reviews: ReviewItem[] }>("/admin/reviews");
      setReviews(res.reviews);
    } catch (e) {
      setError(describeError(e, "Failed to load course reviews."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Course reviews & approvals"
        description="Inspect mentor-submitted courses, review blueprint compliance & QA checks, leave feedback, and publish versions."
      />

      {loading ? (
        <Spinner label="Loading review queue…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : reviews.length === 0 ? (
        <EmptyState
          title="No submitted reviews yet"
          description="Once mentors submit an assigned course from their Studio, it appears here for QA and publication."
          action={<Link href="/dashboard/admin/courses" className={buttonClass("secondary", "sm")}>Open course blueprints</Link>}
        />
      ) : (
        <Panel>
          <div className="divide-y divide-slate-200">
            {reviews.map((r) => (
              <div key={r.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-ink-900">
                    {r.courseVersion.course.title}{" "}
                    <span className="text-xs font-normal text-slate-500">v{r.courseVersion.versionNumber}</span>
                  </p>
                  <p className="text-xs text-slate-600">
                    Submitted by {r.submittedBy.firstName} {r.submittedBy.lastName} on {formatDate(r.submittedAt)} · Open comments: {r._count.comments}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {r.status.replace(/_/g, " ")}
                  </span>
                  <Link
                    href={`/dashboard/admin/courses/${r.courseVersion.course.id}?tab=review`}
                    className={buttonClass("primary", "sm")}
                  >
                    Open workbench
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
