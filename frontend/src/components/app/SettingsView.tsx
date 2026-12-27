"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiPost } from "@/lib/api";
import { useAuth } from "./AuthProvider";
import ProfileView from "./ProfileView";
import { notifyError, notifySuccess } from "@/lib/notify";
import { formatDate } from "@/lib/format";
import Button, { buttonClass } from "@/components/ui/Button";
import Spinner from "@/components/ui/Spinner";
import type { Me } from "@/lib/app-types";

export default function SettingsView() {
  const { user, loading, refresh, signOut } = useAuth();
  const router = useRouter();
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  if (loading || !user) return <Spinner label="Loading settings…" />;

  async function runLifecycle(action: "archive" | "cancel-archive" | "deactivate") {
    if (!user) return;
    const labels = {
      archive: "archive",
      "cancel-archive": "keep",
      deactivate: "deactivate",
    } as const;
    if (!confirm(`Are you sure you want to ${labels[action]} this account?`)) return;
    setLifecycleBusy(true);
    try {
      await apiPost<{ user: Me }>(`/auth/${action}`);
      await refresh();
      if (action === "deactivate") {
        await signOut();
        router.replace(`/reactivate?email=${encodeURIComponent(user.email)}&deactivated=1`);
        return;
      }
      notifySuccess(
        action === "archive"
          ? "Archived. Your account will be deactivated in 30 days unless you keep it."
          : "Account status updated.",
      );
    } catch (err) {
      notifyError(err instanceof Error ? err.message : "Could not update your account.");
    } finally {
      setLifecycleBusy(false);
    }
  }

  const archived = Boolean(user.deactivationScheduledAt) && user.isActive;

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Settings</h1>
        <p className="mt-2 text-[15px] text-muted">
          Update your profile details, upload your mentor resume, and manage your account settings.
        </p>
      </header>

      {/* Profile + Bio + Resume (Unified per spec) */}
      <ProfileView embedded />

      {/* Account Lifecycle */}
      <section className="border-y border-rule bg-paper px-5 py-6 sm:px-7">
        <h2 className="font-display text-lg font-semibold text-ink">Account status</h2>

        {archived ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">
              This account is set to be deactivated on {formatDate(user.deactivationScheduledAt as string)}.
            </p>
            <p className="mt-1 text-amber-800">
              You can keep using EduAltTech until then. Cancel the archive to stay active, or deactivate now.
            </p>
          </div>
        ) : !user.isActive ? (
          <div className="mt-4 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger">
            <p className="font-semibold">This account is deactivated.</p>
            <p className="mt-1">
              Your data is kept. Re-enter your password on the{" "}
              <Link href={`/reactivate?email=${encodeURIComponent(user.email)}`} className="font-semibold underline">
                reactivation page
              </Link>{" "}
              to restore access.
            </p>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">
            Your account is active. You can archive it to schedule deactivation in 30 days, or deactivate it right away.
            Deactivated accounts keep their data and can be reactivated by signing in again.
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          {archived && (
            <Button size="sm" variant="secondary" loading={lifecycleBusy} onClick={() => void runLifecycle("cancel-archive")}>
              Keep my account
            </Button>
          )}
          {!archived && user.isActive && (
            <Button size="sm" variant="secondary" loading={lifecycleBusy} onClick={() => void runLifecycle("archive")}>
              Archive account (30 days)
            </Button>
          )}
          {user.isActive && (
            <Button size="sm" variant="danger" loading={lifecycleBusy} onClick={() => void runLifecycle("deactivate")}>
              Deactivate now
            </Button>
          )}
          <Link href="/dashboard" className={buttonClass("ghost", "sm")}>
            Back to dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
