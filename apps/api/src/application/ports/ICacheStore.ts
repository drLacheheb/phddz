export interface CacheIncrementResult {
  count: number
  ttlMs: number
}

export interface ICacheStore {
  get(key: string): Promise<string | null>
  getAndDelete(key: string): Promise<string | null>
  set(key: string, value: string, ttlSeconds?: number): Promise<void>
  delete(key: string): Promise<void>
  /** A positive window is fixed at the first increment. Omit it for a persistent counter (ttlMs: -1). */
  increment(key: string, windowMs?: number): Promise<CacheIncrementResult>
  close(): Promise<void>
}
