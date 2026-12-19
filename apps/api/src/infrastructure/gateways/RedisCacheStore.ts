import Redis from 'ioredis'

import type { CacheIncrementResult, ICacheStore } from '../../application/ports'
import { InMemoryCacheStore } from './InMemoryCacheStore'

const DEFAULT_COMMAND_TIMEOUT_MS = 2_000

function readCounter(results: [Error | null, unknown][] | null): CacheIncrementResult {
  const count = results?.[0]?.[1]
  const remaining = results?.[2]?.[1]
  if (typeof count !== 'number' || typeof remaining !== 'number' || results?.some(([err]) => err)) {
    throw new Error('Redis counter transaction failed')
  }
  return { count, ttlMs: remaining === -1 ? -1 : Math.max(1, remaining) }
}

/**
 * Redis-backed ICacheStore powered by ioredis with fail-open cache reads/writes
 * and automatic InMemoryCacheStore fallback for rate-limit increments.
 */
export class RedisCacheStore implements ICacheStore {
  private readonly client: Redis
  private readonly fallback = new InMemoryCacheStore()
  private closed = false

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      protocol: 2,
      enableReadyCheck: true,
      disableClientInfo: true,
      connectTimeout: DEFAULT_COMMAND_TIMEOUT_MS,
      commandTimeout: DEFAULT_COMMAND_TIMEOUT_MS,
      maxRetriesPerRequest: 0,
      retryStrategy: (attempt) => Math.min(attempt * 50, DEFAULT_COMMAND_TIMEOUT_MS)
    })
    // Avoid unhandled EventEmitter 'error' crashes during background reconnects.
    this.client.on('error', () => undefined)
  }

  async get(key: string): Promise<string | null> {
    if (this.closed) {
      return null
    }
    try {
      return await this.client.get(key)
    } catch {
      return null
    }
  }

  async getAndDelete(key: string): Promise<string | null> {
    if (this.closed) {
      return null
    }
    try {
      return await this.client.getdel(key)
    } catch {
      return null
    }
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (this.closed) {
      return
    }
    try {
      if (ttlSeconds !== undefined && ttlSeconds > 0) {
        await this.client.set(key, value, 'EX', Math.ceil(ttlSeconds))
        return
      }
      await this.client.set(key, value)
    } catch {
      // Fail open so transient Redis outages never break HTTP responses.
    }
  }

  async delete(key: string): Promise<void> {
    if (this.closed) {
      return
    }
    try {
      await this.client.del(key)
    } catch {
      // Fail open so transient Redis outages never block cache invalidation paths.
    }
  }

  async increment(key: string, windowMs?: number): Promise<CacheIncrementResult> {
    const ttlMs = windowMs && windowMs > 0 ? Math.max(1, Math.floor(windowMs)) : 0
    if (this.closed) {
      return this.fallback.increment(key, ttlMs)
    }
    try {
      const transaction = this.client.multi().incr(key)
      if (ttlMs) {
        // Redis 7 NX installs the deadline exactly once, even under contention.
        transaction.pexpire(key, ttlMs, 'NX')
      } else {
        // Also repair a catalog counter left with a TTL by a previous version.
        transaction.persist(key)
      }
      return readCounter(await transaction.pttl(key).exec())
    } catch {
      return this.fallback.increment(key, ttlMs)
    }
  }

  async close(): Promise<void> {
    this.closed = true
    if (this.client.status === 'end') {
      return
    }
    if (this.client.status === 'ready') {
      try {
        await this.client.quit()
        return
      } catch {
        // Fall through to immediate socket close if QUIT fails.
      }
    }
    this.client.disconnect()
  }
}
