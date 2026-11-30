import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config/env.js";
import { fastCache } from "../utils/cache.js";

let admin: SupabaseClient | null = null;
let anon: SupabaseClient | null = null;

/** Service-role client - server-side only, never leaves the backend. */
export function supabaseAdmin(): SupabaseClient {
  admin ??= createClient(config.supabase.url, config.supabase.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return admin;
}

export function supabaseAnon(): SupabaseClient {
  anon ??= createClient(config.supabase.url, config.supabase.anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return anon;
}

export interface AuthUser {
  id: string;
  email: string;
}

/** Resolves a Supabase access token to its auth user, or null when invalid/expired. */
export async function getUserByToken(token: string): Promise<AuthUser | null> {
  const cacheKey = `auth:token:${token}`;
  const cached = fastCache.get<AuthUser>(cacheKey);
  if (cached) return cached;

  const { data, error } = await supabaseAdmin().auth.getUser(token);
  if (error || !data.user?.email) return null;

  const authUser = { id: data.user.id, email: data.user.email };
  // Cache active token for 60 seconds to avoid repeating remote HTTP handshakes
  fastCache.set(cacheKey, authUser, 60_000);
  return authUser;
}
