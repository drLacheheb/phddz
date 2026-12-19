import { LRUCache } from 'lru-cache'

import type { CacheIncrementResult, ICacheStore } from '../../application/ports'

const DEFAULT_MAX_ENTRIES = 2000

export interface InMemoryCacheStoreOptions {
  maxEntries?: number
  now?: () => number
}

function toNextCount(rawValue: string): number {
  const parsed = Number(rawValue)
  return Number.isFinite(parsed) ? parsed + 1 : 1
}

/**
 * In-memory ICacheStore backed by lru-cache with TTL expiry and fixed-window counters.
 */
export class InMemoryCacheStore implements ICacheStore {
  private readonly cache: LRUCache<string, string>
  private readonly maxEntries: number

  constructor(options: InMemoryCacheStoreOptions = {}) {
    this.maxEntries = Math.max(1, Math.floor(options.maxEntries ?? DEFAULT_MAX_ENTRIES))
    const customNow = options.now
    this.cache = new LRUCache<string, string>({
      max: this.maxEntries,
      ttlAutopurge: false,
      ttlResolution: 0,
      // Offset custom clocks by +1 because lru-cache treats start === 0 as non-expiring.
      perf: { now: customNow ? () => customNow() + 1 : () => Date.now() }
    })
  }

  private purgeStaleIfFull(): void {
    if (this.cache.size >= this.maxEntries) {
      this.cache.purgeStale()
    }
  }

  private writeIncrementEntry(
    key: string,
    nextCount: number,
    windowMs: number | undefined
  ): CacheIncrementResult {
    const ttlMs = windowMs && windowMs > 0 ? Math.max(1, Math.floor(windowMs)) : 0
    this.purgeStaleIfFull()
    this.cache.set(key, String(nextCount), { ttl: ttlMs })
    return { count: nextCount, ttlMs: ttlMs > 0 ? ttlMs : -1 }
  }

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.cache.get(key) ?? null)
  }

  getAndDelete(key: string): Promise<string | null> {
    const value = this.cache.get(key)
    if (value !== undefined) {
      this.cache.delete(key)
    }
    return Promise.resolve(value ?? null)
  }

  set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.purgeStaleIfFull()
    const ttlMs = ttlSeconds !== undefined && ttlSeconds > 0 ? ttlSeconds * 1000 : 0
    this.cache.set(key, value, { ttl: ttlMs })
    return Promise.resolve()
  }

  delete(key: string): Promise<void> {
    this.cache.delete(key)
    return Promise.resolve()
  }

  increment(key: string, windowMs?: number): Promise<CacheIncrementResult> {
    const existing = this.cache.get(key)
    const remaining = existing !== undefined ? this.cache.getRemainingTTL(key) : 0
    if (existing !== undefined && windowMs && windowMs > 0 && Number.isFinite(remaining)) {
      if (remaining > 0) {
        const nextCount = toNextCount(existing)
        this.cache.set(key, String(nextCount), { noUpdateTTL: true })
        return Promise.resolve({ count: nextCount, ttlMs: Math.max(1, Math.ceil(remaining)) })
      }
      return Promise.resolve(this.writeIncrementEntry(key, 1, windowMs))
    }

    const nextCount = existing !== undefined ? toNextCount(existing) : 1
    return Promise.resolve(this.writeIncrementEntry(key, nextCount, windowMs))
  }

  close(): Promise<void> {
    this.cache.clear()
    return Promise.resolve()
  }
}
