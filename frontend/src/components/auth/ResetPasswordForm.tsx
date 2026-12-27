"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { clearSession, PASSWORD_MIN_LENGTH } from "@/lib/auth";
import Button from "@/components/ui/Button";
import LinkButton from "@/components/ui/LinkButton";
import Spinner from "@/components/ui/Spinner";
import { PasswordField } from "./Field";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const settled = useRef(false);
  const verifyPromiseRef = useRef<Promise<boolean> | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!Object.keys(errors).length) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  useEffect(() => {
    const sb = getSupabase();
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const settle = (next: "ready" | "invalid") => {
      if (cancelled || settled.current) return;
      settled.current = true;
      if (timer !== null) clearTimeout(timer);
      setState(next);
    };

    const params = new URLSearchParams(window.location.search);
    const tokenHash = params.get("token_hash");
    const otpType = (params.get("type") ?? params.get("amp;type") ?? "recovery") as "recovery";

    if (tokenHash) {
      if (!verifyPromiseRef.current) {
        verifyPromiseRef.current = sb.auth
          .verifyOtp({ token_hash: tokenHash, type: otpType })
          .then(({ data, error: verifyError }) => Boolean(!verifyError && data.session))
          .catch(() => false);
      }
      void verifyPromiseRef.current.then((ok) => {
        if (ok) {
          window.history.replaceState(null, "", window.location.pathname);
          settle("ready");
        } else {
          settle("invalid");
        }
      });
      return () => {
        cancelled = true;
      };
    }

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      if (session) settle("ready");
    });

    const hasAuthParams =
      window.location.hash.includes("access_token") ||
      window.location.search.includes("code=");

    void sb.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        settle("ready");
        return;
      }
      if (!hasAuthParams) {
        settle("invalid");
        return;
      }
      // Only wait for Supabase detectSessionInUrl if the URL carries recovery tokens.
      timer = setTimeout(async () => {
        const { data } = await sb.auth.getSession();
        settle(data.session ? "ready" : "invalid");
      }, 2000);
    });

    return () => {
      cancelled = true;
      if (timer !== null) clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const errs: Record<string, string> = {};
    if (password.length < PASSWORD_MIN_LENGTH) errs.password = `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
    if (confirm !== password) errs.confirm = "Passwords do not match.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setPending(true);
    const { error: updateError } = await getSupabase().auth.updateUser({ password });
    if (updateError) {
      const code = (updateError as { code?: string }).code;
      const msg = updateError.message?.toLowerCase() ?? "";
      if (code === "same_password" || msg.includes("different from the old password")) {
        setError("New password must be different from your current password.");
      } else if (code === "weak_password" || msg.includes("weak")) {
        setError(updateError.message || "Please choose a stronger password.");
      } else if (msg.includes("expired") || msg.includes("session") || msg.includes("jwt")) {
        setError("We could not update your password. The link may have expired. Please request a new one.");
      } else {
        setError(updateError.message || "We could not update your password. Please try again.");
      }
      setPending(false);
      return;
    }
    // Revoke every other session so a stolen token can't survive a reset.
    await getSupabase().auth.signOut({ scope: "others" });
    await clearSession();
    router.replace("/login?reset=1");
  }

  if (state === "checking") return <Spinner label="Checking your reset link…" />;

  if (state === "invalid") {
    return (
      <div className="space-y-4">
        <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">
          This password reset link is invalid, expired, or has already been used.
        </p>
        <LinkButton href="/forgot-password" className="w-full">
          Request a new link
        </LinkButton>
        <p className="text-center text-sm text-ink-600">
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} className="space-y-4" noValidate>
      <PasswordField
        label="New password"
        name="password"
        autoComplete="new-password"
        value={password}
        error={errors.password}
        showRequirements
        onChange={(e) => setPassword(e.target.value)}
      />
      <PasswordField
        label="Confirm new password"
        name="confirm"
        autoComplete="new-password"
        value={confirm}
        error={errors.confirm}
        onChange={(e) => setConfirm(e.target.value)}
      />
      <Button type="submit" className="w-full" loading={pending}>
        Update password
      </Button>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
