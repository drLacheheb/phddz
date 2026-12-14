import type { MiddlewareHandler } from 'hono'

export interface SubmissionRateLimitOptions {
  maxRequests: number
  windowMs: number
  now?: () => number
}

const MAX_TRACKED_KEYS = 1000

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

function pruneStaleBuckets(buckets: Map<string, number[]>, cutoff: number): void {
  if (buckets.size <= MAX_TRACKED_KEYS) {
    return
  }
  for (const [key, timestamps] of buckets) {
    const active = timestamps.filter((timestamp) => timestamp > cutoff)
    if (active.length === 0) {
      buckets.delete(key)
    } else {
      buckets.set(key, active)
    }
  }
}

export function createSubmissionRateLimitMiddleware(
  options: SubmissionRateLimitOptions
): MiddlewareHandler {
  const buckets = new Map<string, number[]>()
  const readNow = options.now ?? (() => Date.now())

  return async (c, next) => {
    const currentTime = readNow()
    const cutoff = currentTime - options.windowMs
    pruneStaleBuckets(buckets, cutoff)

    const clientKey = extractClientKey(c.req.raw.headers)
    const active = (buckets.get(clientKey) ?? []).filter((timestamp) => timestamp > cutoff)

    if (active.length >= options.maxRequests) {
      const oldest = active[0] ?? currentTime
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + options.windowMs - currentTime) / 1000)
      )
      buckets.set(clientKey, active)
      c.header('Retry-After', String(retryAfterSeconds))
      return c.json(
        {
          error: 'Too many submissions from your network. Please wait a few minutes and try again.'
        },
        429
      )
    }

    active.push(currentTime)
    buckets.set(clientKey, active)
    await next()
    return undefined
  }
}
