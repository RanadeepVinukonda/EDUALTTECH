"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { apiGet, clearApiCache, SESSION_EXPIRED_EVENT } from "@/lib/api";
import { getSupabase } from "@/lib/supabase";
import { safeNext } from "@/lib/auth";
import type { Me, Membership, MyCourses } from "@/lib/app-types";

interface AuthValue {
  user: Me | null;
  loading: boolean;
  memberships: Map<string, Membership>;
  refresh: () => Promise<void>;
  updateUser: (user: Me) => void;
  signOut: () => Promise<void>;
  isSigningOut: () => boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

function buildMemberships(mine: MyCourses): Map<string, Membership> {
  const map = new Map<string, Membership>();
  for (const row of mine.learning) {
    map.set(row.course.slug, {
      role: "LEARNER",
      progressPct: row.progressPct,
      mentor: row.mentor ? `${row.mentor.firstName} ${row.mentor.lastName}` : undefined,
      students: 0,
      lessonsPublished: 0,
      lessonsTotal: 0,
      nextMeetingAt: null,
    });
  }
  for (const row of mine.mentoring) {
    map.set(row.course.slug, {
      role: "MENTOR",
      progressPct: 0,
      students: row.course._count?.participants ?? 0,
      lessonsPublished: row.lessonsPublished ?? 0,
      lessonsTotal: row.lessonsTotal ?? 0,
      nextMeetingAt: row.nextMeetingAt ?? null,
    });
  }
  return map;
}

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Me | null>(null);
  const [memberships, setMemberships] = useState<Map<string, Membership>>(() => new Map());
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const handlingExpiry = useRef(false);
  const signingOut = useRef(false);

  const load = useCallback(async () => {
    const { data } = await getSupabase().auth.getSession();
    if (!data.session) {
      setUser(null);
      setMemberships(new Map());
      setLoading(false);
      return;
    }
    try {
      const [meRes, mineRes] = await Promise.all([
        apiGet<{ user: Me }>("/auth/me"),
        apiGet<MyCourses>("/courses/mine").catch(() => null),
      ]);
      signingOut.current = false;
      setUser(meRes.user);
      setMemberships(mineRes ? buildMemberships(mineRes) : new Map());
    } catch {
      setUser(null);
      setMemberships(new Map());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // Session refreshes / sign-outs flip the profile too (OAuth callback lands here).
    const { data } = getSupabase().auth.onAuthStateChange(() => void load());
    return () => data.subscription.unsubscribe();
  }, [load]);

  // A 401 from any request means the backend rejected our credentials. Clear the
  // session and route to sign-in exactly once, preserving the intended destination.
  useEffect(() => {
    const onExpired = async () => {
      const here = pathname || "/dashboard";
      if (here.startsWith("/login") || here.startsWith("/signup")) return;
      if (handlingExpiry.current) return;
      handlingExpiry.current = true;
      try {
        await getSupabase().auth.signOut();
        setUser(null);
        setMemberships(new Map());
        router.replace(`/login?next=${encodeURIComponent(safeNext(here))}&expired=1`);
      } finally {
        // Re-arm after the redirect settles so a later expiry is handled too.
        window.setTimeout(() => {
          handlingExpiry.current = false;
        }, 1500);
      }
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, [router, pathname]);

  const updateUser = useCallback((nextUser: Me) => {
    signingOut.current = false;
    setUser(nextUser);
    setLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    clearApiCache();
    await getSupabase().auth.signOut();
    setUser(null);
    setMemberships(new Map());
  }, []);

  const isSigningOut = useCallback(() => signingOut.current, []);

  return (
    <AuthContext.Provider value={{ user, loading, memberships, refresh: load, updateUser, signOut, isSigningOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
