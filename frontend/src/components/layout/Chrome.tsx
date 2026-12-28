"use client";

import { usePathname } from "next/navigation";
import PublicHeader from "./PublicHeader";
import PublicFooter from "./PublicFooter";
import OfflineBanner from "@/components/ui/OfflineBanner";
import SmoothScrollProvider from "@/components/ui/SmoothScrollProvider";
import DashboardShell from "@/components/app/DashboardShell";
import { useAuth } from "@/components/app/AuthProvider";

// Auth transitions render with no page chrome at all.
const AUTH_BARE = [
  "/login",
  "/signup",
  "/verify-email",
  "/complete-registration",
  "/forgot-password",
  "/reset-password",
  "/onboarding",
  "/reactivate",
  "/auth",
];

// Routes that are bare until signed in, then get the workspace shell.
const AUTH_FLOW = ["/checkout"];

export default function Chrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const { user, loading } = useAuth();

  const matches = (p: string) => pathname === p || pathname.startsWith(`${p}/`);

  const bare = (
    <>
      <SmoothScrollProvider />
      <OfflineBanner />
      <div id="main" className="flex-1 flex flex-col">
        {children}
      </div>
    </>
  );

  // Dashboard and dedicated course player routes supply their own shell and auth redirects.
  if (matches("/dashboard") || matches("/learn")) return bare;

  if (AUTH_BARE.some(matches)) return bare;

  // Checkout and other auth-flow pages render their own shell immediately.
  if (AUTH_FLOW.some(matches)) return bare;

  // Never block public pages on the auth check. They are static/cached HTML,
  // so render the normal header and footer right away; signed-in users swap
  // to the workspace shell once their profile resolves.
  if (!loading && user) {
    return (
      <>
        <SmoothScrollProvider />
        <OfflineBanner />
        <DashboardShell>{children}</DashboardShell>
        <PublicFooter />
      </>
    );
  }

  return (
    <>
      <SmoothScrollProvider />
      <OfflineBanner />
      <PublicHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <PublicFooter />
    </>
  );
}
