import type { CacheIncrementResult, ICacheStore } from '../../application/ports'

interface CacheEntry {
  value: string
  expiresAt: number | null
}

const DEFAULT_MAX_ENTRIES = 2000

export class InMemoryCacheStore implements ICacheStore {
  private readonly entries = new Map<string, CacheEntry>()
  private readonly maxEntries: number
  private readonly now: () => number

  constructor(options: { maxEntries?: number; now?: () => number } = {}) {
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES
    this.now = options.now ?? (() => Date.now())
  }

  private pruneIfFull(): void {
    if (this.entries.size < this.maxEntries) {
      return
    }
    const currentTime = this.now()
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt !== null && entry.expiresAt <= currentTime) {
        this.entries.delete(key)
      }
    }
    while (this.entries.size >= this.maxEntries) {
      const oldestKey = this.entries.keys().next().value
      if (oldestKey === undefined) {
        break
      }
      this.entries.delete(oldestKey)
    }
  }

  private readActiveEntry(key: string): CacheEntry | null {
    const entry = this.entries.get(key)
    if (!entry) {
      return null
    }
    if (entry.expiresAt !== null && entry.expiresAt <= this.now()) {
      this.entries.delete(key)
      return null
    }
    this.entries.delete(key)
    this.entries.set(key, entry)
    return entry
  }

  get(key: string): Promise<string | null> {
    return Promise.resolve(this.readActiveEntry(key)?.value ?? null)
  }

  getAndDelete(key: string): Promise<string | null> {
    const entry = this.readActiveEntry(key)
    this.entries.delete(key)
    return Promise.resolve(entry?.value ?? null)
  }

  set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.pruneIfFull()
    const expiresAt =
      ttlSeconds !== undefined && ttlSeconds > 0 ? this.now() + ttlSeconds * 1000 : null
    this.entries.delete(key)
    this.entries.set(key, { value, expiresAt })
    return Promise.resolve()
  }

  delete(key: string): Promise<void> {
    this.entries.delete(key)
    return Promise.resolve()
  }

  increment(key: string, windowMs?: number): Promise<CacheIncrementResult> {
    const currentTime = this.now()
    const existing = this.readActiveEntry(key)
    const parsed = existing ? Number(existing.value) : 0
    const nextCount = Number.isFinite(parsed) ? parsed + 1 : 1
    let expiresAt = existing?.expiresAt ?? null

    if (windowMs !== undefined && windowMs > 0 && expiresAt === null) {
      expiresAt = currentTime + windowMs
    }

    this.pruneIfFull()
    this.entries.delete(key)
    this.entries.set(key, { value: String(nextCount), expiresAt })
    const ttlMs = expiresAt === null ? -1 : Math.max(1, expiresAt - currentTime)
    return Promise.resolve({ count: nextCount, ttlMs })
  }

  close(): Promise<void> {
    this.entries.clear()
    return Promise.resolve()
  }
}
