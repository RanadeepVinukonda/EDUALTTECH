import type { PrismaClient } from "@prisma/client";

export const USERNAME_BLOOM_BITS = 16384; // 2 KB bitset (~1% FP rate up to ~1,700 usernames)
export const USERNAME_BLOOM_HASHES = 4;

interface BloomCache {
  bytes: Uint8Array;
  bitsBase64: string;
  version: number;
  expiresAt: number;
}

let cache: BloomCache | null = null;
let versionSeq = 1;

function fnv1a(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function djb2Mix(input: string): number {
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  }
  // Ensure odd non-zero step for double hashing
  return ((h >>> 0) | 1);
}

export function usernameBloomIndices(username: string, size = USERNAME_BLOOM_BITS, hashes = USERNAME_BLOOM_HASHES): number[] {
  const norm = username.trim().toLowerCase();
  const h1 = fnv1a(norm);
  const h2 = djb2Mix(norm);
  const out: number[] = [];
  for (let i = 0; i < hashes; i++) {
    out.push(((h1 + Math.imul(i, h2)) >>> 0) % size);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary);
}

export function buildUsernameBloom(usernames: Iterable<string>): { bytes: Uint8Array; bitsBase64: string } {
  const bytes = new Uint8Array(USERNAME_BLOOM_BITS / 8);
  for (const name of usernames) {
    if (!name.trim()) continue;
    for (const bit of usernameBloomIndices(name)) {
      const idx = bit >> 3;
      bytes[idx] = (bytes[idx] ?? 0) | (1 << (bit & 7));
    }
  }
  return { bytes, bitsBase64: bytesToBase64(bytes) };
}

export function bloomHasBit(bytes: Uint8Array, username: string, size = USERNAME_BLOOM_BITS, hashes = USERNAME_BLOOM_HASHES): boolean {
  for (const bit of usernameBloomIndices(username, size, hashes)) {
    if ((bytes[bit >> 3]! & (1 << (bit & 7))) === 0) {
      return false;
    }
  }
  return true;
}

async function ensureBloom(prisma: PrismaClient): Promise<BloomCache> {
  if (cache && Date.now() < cache.expiresAt) return cache;
  const rows = await prisma.user.findMany({
    where: { username: { not: null } },
    select: { username: true },
  });
  const built = buildUsernameBloom(rows.map((r) => r.username ?? ""));
  cache = {
    bytes: built.bytes,
    bitsBase64: built.bitsBase64,
    version: versionSeq,
    expiresAt: Date.now() + 60_000,
  };
  return cache;
}

export async function getUsernameBloomPayload(prisma: PrismaClient) {
  const entry = await ensureBloom(prisma);
  return {
    bits: entry.bitsBase64,
    size: USERNAME_BLOOM_BITS,
    hashes: USERNAME_BLOOM_HASHES,
    version: entry.version,
  };
}

export async function bloomMightContainUsername(prisma: PrismaClient, username: string): Promise<boolean> {
  const entry = await ensureBloom(prisma);
  return bloomHasBit(entry.bytes, username);
}

export function addUsernameToBloom(username: string): void {
  if (!cache || !username.trim()) return;
  for (const bit of usernameBloomIndices(username)) {
    const idx = bit >> 3;
    cache.bytes[idx] = (cache.bytes[idx] ?? 0) | (1 << (bit & 7));
  }
  cache.bitsBase64 = bytesToBase64(cache.bytes);
  cache.version = ++versionSeq;
}

export function invalidateUsernameBloom(): void {
  versionSeq++;
  cache = null;
}
