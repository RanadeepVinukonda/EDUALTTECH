"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { apiDelete, apiGet } from "@/lib/api";
import type { WishlistItem } from "@/lib/app-types";
import { notifyError, notifyLoading, notifySuccess } from "@/lib/notify";
import { buttonClass } from "@/components/ui/Button";
import IconActionButton from "@/components/ui/IconActionButton";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import CourseCard from "@/components/landing/CourseCard";
import { ConfirmDialog } from "@/components/app/admin/admin-ui";

export const WISHLIST_CHANGED_EVENT = "edu:wishlist-changed";

export default function WishlistView() {
  const [items, setItems] = useState<WishlistItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<WishlistItem | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const { items: rows } = await apiGet<{ items: WishlistItem[] }>("/wishlist");
      setItems(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your wishlist.");
    }
  }, []);

  useEffect(() => {
    void load();
    const onChanged = () => void load();
    window.addEventListener(WISHLIST_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(WISHLIST_CHANGED_EVENT, onChanged);
  }, [load]);

  async function confirmRemove() {
    if (!confirmTarget || removingId) return;
    const item = confirmTarget;
    setRemovingId(item.courseId);
    const toastId = notifyLoading(`Removing "${item.course.title}"…`);
    try {
      await apiDelete(`/wishlist/${item.courseId}`);
      setItems((prev) => (prev ? prev.filter((x) => x.courseId !== item.courseId) : prev));
      setConfirmTarget(null);
      notifySuccess("Removed from your wishlist.", toastId);
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(WISHLIST_CHANGED_EVENT));
      }
      void load();
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not remove this course.", toastId);
    } finally {
      setRemovingId(null);
    }
  }

  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!items) return <Spinner label="Loading your wishlist…" />;

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Wishlist</h1>
        <EmptyState
          title="Your wishlist is empty"
          description="Save courses you're interested in and find them here later."
          action={
            <Link href="/courses" className={buttonClass("primary", "sm")}>
              Browse courses
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Wishlist</h1>
        <p className="mt-2 text-[15px] text-muted">Saved courses. Saving does not enroll you. That happens at checkout.</p>
      </header>

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const available = item.course.status === "PUBLISHED";
          const busy = removingId === item.courseId;
          return (
            <li key={item.id}>
              <CourseCard
                course={item.course}
                unavailable={!available}
                viewLabel="View"
                actions={
                  <IconActionButton
                    icon="delete"
                    label={busy ? "Removing" : "Remove"}
                    onClick={() => setConfirmTarget(item)}
                    disabled={busy}
                    aria-label={`Remove ${item.course.title} from wishlist`}
                  />
                }
              />
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Remove from wishlist"
        confirmLabel={removingId ? "Removing…" : "Remove"}
        tone="danger"
        busy={Boolean(removingId)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => void confirmRemove()}
      >
        {confirmTarget ? `Remove "${confirmTarget.course.title}" from your wishlist?` : null}
      </ConfirmDialog>
    </div>
  );
}
