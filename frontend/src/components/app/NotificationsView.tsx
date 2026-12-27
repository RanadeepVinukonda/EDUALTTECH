"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { apiGet, apiPost, apiPut, signalNotificationsChanged } from "@/lib/api";
import type { NotificationItem } from "@/lib/app-types";
import { formatDate } from "@/lib/format";
import { notifyError, notifySuccess } from "@/lib/notify";
import { cn } from "@/lib/cn";
import Spinner from "@/components/ui/Spinner";
import ErrorState from "@/components/ui/ErrorState";
import EmptyState from "@/components/ui/EmptyState";
import { buttonClass } from "@/components/ui/Button";

type Filter = "all" | "unread";
const LIMIT = 20;

interface NotificationPrefs {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  classReminders: boolean;
  paymentEmails: boolean;
  applicationEmails: boolean;
}

export default function NotificationsView() {
  const router = useRouter();
  const pathname = usePathname();
  const [filter, setFilter] = useState<Filter>("all");
  const [ready, setReady] = useState(false);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [savingPref, setSavingPref] = useState<keyof NotificationPrefs | null>(null);

  const load = useCallback(
    async (targetPage: number, replace: boolean) => {
      if (replace) setError(null);
      else setLoadingMore(true);
      try {
        const data = await apiGet<{
          notifications: NotificationItem[];
          unread: number;
          hasMore: boolean;
        }>("/notifications", { page: targetPage, limit: LIMIT, unreadOnly: filter === "unread" ? true : undefined });
        setUnread(data.unread);
        setHasMore(data.hasMore);
        setPage(targetPage);
        setItems((prev) => (replace || !prev ? data.notifications : [...prev, ...data.notifications]));
      } catch (e) {
        if (replace) setError(e instanceof Error ? e.message : "Could not load notifications.");
        else notifyError(e instanceof Error ? e.message : "Could not load more notifications.");
      } finally {
        setLoadingMore(false);
      }
    },
    [filter],
  );

  // Restore the filter from the URL.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("filter") === "unread") setFilter("unread");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    void load(1, true);
    apiGet<{ preferences: NotificationPrefs }>("/notifications/preferences")
      .then((res) => setPrefs(res.preferences))
      .catch(() => undefined);
  }, [load, ready]);

  async function togglePref(key: keyof NotificationPrefs) {
    if (!prefs || savingPref) return;
    const nextVal = !prefs[key];
    setSavingPref(key);
    try {
      const res = await apiPut<{ preferences: NotificationPrefs }>("/notifications/preferences", { [key]: nextVal });
      setPrefs(res.preferences);
      notifySuccess("Notification preferences saved.");
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Could not save notification preference.");
    } finally {
      setSavingPref(null);
    }
  }

  // Keep the filter in the URL.
  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(window.location.search);
    if (filter === "unread") params.set("filter", "unread");
    else params.delete("filter");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [filter, ready, pathname, router]);

  useEffect(() => {
    function onFocus() {
      void load(1, true);
    }
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [load]);

  async function markAll() {
    if (busy) return;
    setBusy(true);
    try {
      await apiPost("/notifications/read", {});
      notifySuccess("All notifications marked read.");
      signalNotificationsChanged();
      await load(1, true);
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Could not mark notifications read.");
    } finally {
      setBusy(false);
    }
  }

  async function markOne(n: NotificationItem) {
    if (busy || n.readAt) return;
    setBusy(true);
    try {
      await apiPost("/notifications/read", { ids: [n.id] });
      setItems((prev) => prev?.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)) ?? prev);
      setUnread((u) => Math.max(0, u - 1));
      signalNotificationsChanged();
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Could not update the notification.");
      await load(1, true);
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ErrorState message={error} onRetry={() => void load(1, true)} />;
  if (!items) return <Spinner label="Loading notifications…" />;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-ink">Notifications</h1>
          <p className="mt-1 text-sm text-muted">
            {unread > 0 ? `${unread} unread` : "You're all caught up."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Notification filter" className="flex gap-1">
            {(["all", "unread"] as Filter[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  "min-h-11 rounded-full px-4 py-2 text-sm font-semibold capitalize",
                  filter === f ? "bg-accent text-accent-ink" : "bg-paper-2 text-ink-2 hover:bg-paper-3",
                )}
              >
                {f}
              </button>
            ))}
          </div>
          {unread > 0 && (
            <button type="button" className={buttonClass("secondary", "sm")} onClick={() => void markAll()} disabled={busy}>
              Mark all read
            </button>
          )}
        </div>
      </header>

      {prefs && (
        <details className="rounded-xl border border-rule bg-paper-2/40 px-4 py-3">
          <summary className="cursor-pointer text-sm font-semibold text-ink">
            Delivery preferences
          </summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(
              [
                ["inAppEnabled", "In-app notifications"],
                ["emailEnabled", "Transactional emails"],
                ["classReminders", "Live class & interview reminders"],
                ["paymentEmails", "Payment receipts & alerts"],
                ["applicationEmails", "Mentor application updates"],
              ] as Array<[keyof NotificationPrefs, string]>
            ).map(([key, label]) => (
              <label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-rule bg-paper px-3 py-2 text-xs font-medium text-ink">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  disabled={savingPref === key}
                  onChange={() => void togglePref(key)}
                  className="h-4 w-4 accent-brand-600"
                />
              </label>
            ))}
          </div>
        </details>
      )}

      {items.length === 0 ? (
        <EmptyState
          title={filter === "unread" ? "No unread notifications" : "No notifications"}
          description="Updates about your courses, applications, and meetings appear here."
        />
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-rule border-y border-rule bg-paper">
            {items.map((n) => {
              const unreadItem = !n.readAt;
              const body = (
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold text-ink-900">
                    {n.title}
                    {unreadItem && (
                      <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[11px] font-semibold text-brand-700">
                        Unread
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
                  <p className="mt-1 text-xs text-slate-400">{formatDate(n.createdAt)}</p>
                </div>
              );
              return (
                <li key={n.id} className={cn("p-4 sm:p-5", unreadItem && "bg-paper-2/70")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    {n.course ? (
                      <Link
                        href={`/dashboard/courses/${n.course.slug}`}
                        onClick={() => void markOne(n)}
                        className="min-w-0 flex-1"
                      >
                        {body}
                      </Link>
                    ) : (
                      <div className="min-w-0 flex-1">{body}</div>
                    )}
                    {unreadItem && (
                      <button type="button" className={buttonClass("ghost", "sm")} onClick={() => void markOne(n)} disabled={busy}>
                        Mark read
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                className={buttonClass("secondary", "sm")}
                disabled={loadingMore}
                onClick={() => void load(page + 1, false)}
              >
                {loadingMore ? "Loading…" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
