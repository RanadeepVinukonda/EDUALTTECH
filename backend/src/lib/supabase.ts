import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "../config/env.js";
import { fastCache } from "../utils/cache.js";

const clientCache = new Map<string, SupabaseClient>();

function cachedClient(url: string, key: string): SupabaseClient {
  const cacheKey = `${url}:${key.slice(-12)}`;
  let client = clientCache.get(cacheKey);
  if (!client) {
    if (clientCache.size > 8) clientCache.clear();
    client = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    clientCache.set(cacheKey, client);
  }
  return client;
}

/** Service-role client - server-side only, never leaves the backend. */
export function supabaseAdmin(): SupabaseClient {
  return cachedClient(config.supabase.url, config.supabase.serviceRoleKey);
}

export function supabaseAnon(): SupabaseClient {
  return cachedClient(config.supabase.url, config.supabase.anonKey);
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
  fastCache.set(cacheKey, authUser, 60_000);
  return authUser;
}

/** Purges cached session token immediately on logout or deactivation. */
export function invalidateCachedToken(token?: string | null): void {
  if (token) {
    fastCache.delete(`auth:token:${token}`);
  }
}
