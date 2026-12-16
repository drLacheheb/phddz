import type { MiddlewareHandler } from 'hono'

import type { ICacheStore } from '../../../application/ports'
import { InMemoryCacheStore } from '../../../infrastructure/gateways'

export interface SubmissionRateLimitOptions {
  maxRequests: number
  windowMs: number
  now?: () => number
  cacheStore?: ICacheStore
}

const MAX_TRACKED_KEYS = 1000
const RATE_LIMIT_KEY_PREFIX = 'phddz:rl:sub:'

function extractClientKey(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for')
  if (forwarded) {
    const firstIp = forwarded.split(',')[0]?.trim()
    if (firstIp) {
      return firstIp
    }
  }
  const realIp = headers.get('x-real-ip')?.trim()
  if (realIp) {
    return realIp
  }
  const cfIp = headers.get('cf-connecting-ip')?.trim()
  return cfIp && cfIp.length > 0 ? cfIp : 'local'
}

export function createSubmissionRateLimitMiddleware(
  options: SubmissionRateLimitOptions
): MiddlewareHandler {
  const store =
    options.cacheStore ??
    new InMemoryCacheStore({
      maxEntries: MAX_TRACKED_KEYS,
      ...(options.now ? { now: options.now } : {})
    })

  return async (c, next) => {
    const clientKey = extractClientKey(c.req.raw.headers)
    const { count, ttlMs } = await store.increment(
      `${RATE_LIMIT_KEY_PREFIX}${clientKey}`,
      options.windowMs
    )

    if (count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000))
      c.header('Retry-After', String(retryAfterSeconds))
      return c.json(
        {
          error: 'Too many submissions from your network. Please wait a few minutes and try again.'
        },
        429
      )
    }

    await next()
    return undefined
  }
}
