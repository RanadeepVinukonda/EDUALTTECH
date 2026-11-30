interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class FastCache {
  private store = new Map<string, CacheEntry<unknown>>();
  private maxEntries: number;

  constructor(maxEntries = 2000) {
    this.maxEntries = maxEntries;
  }

  get<T>(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    if (this.store.size >= this.maxEntries) {
      // Evict oldest 10%
      const keysToDelete: string[] = [];
      let i = 0;
      for (const k of this.store.keys()) {
        keysToDelete.push(k);
        if (++i >= Math.floor(this.maxEntries * 0.1)) break;
      }
      for (const k of keysToDelete) {
        this.store.delete(k);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }

  deletePattern(prefix: string): number {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
        count++;
      }
    }
    return count;
  }

  clear(): void {
    this.store.clear();
  }
}

export const fastCache = new FastCache();
