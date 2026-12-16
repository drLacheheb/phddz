import type { MiddlewareHandler } from 'hono'

import type { ICacheStore } from '../../../application/ports'
import { PRIVATE_NO_STORE_CACHE_CONTROL } from '../responses/cacheHeaders'

const CATALOG_VERSION_KEY = 'phddz:catalog:ver'
const CATALOG_ENTRY_PREFIX = 'phddz:catalog:v'
const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export interface CatalogCacheMiddlewareOptions {
  cacheStore: ICacheStore
  ttlSeconds: number
  cacheControl: string
}

function shouldSkipCatalogCache(pathname: string): boolean {
  return pathname.endsWith('/file')
}

export function buildCatalogCacheKey(version: string, requestUrl: string): string {
  const parsed = new URL(requestUrl)
  const entries = Array.from(parsed.searchParams.entries()).sort(([keyA, valA], [keyB, valB]) => {
    const keyDiff = keyA.localeCompare(keyB)
    return keyDiff !== 0 ? keyDiff : valA.localeCompare(valB)
  })
  const normalizedParams = new URLSearchParams(entries)
  const query = normalizedParams.toString()
  const suffix = query.length > 0 ? `?${query}` : ''
  return `${CATALOG_ENTRY_PREFIX}${version}:${parsed.pathname}${suffix}`
}

async function readCatalogVersion(cacheStore: ICacheStore): Promise<string> {
  return (await cacheStore.get(CATALOG_VERSION_KEY)) ?? '0'
}

export async function invalidateCatalogCache(cacheStore: ICacheStore): Promise<void> {
  await cacheStore.increment(CATALOG_VERSION_KEY)
}

export function createCatalogCacheMiddleware(
  options: CatalogCacheMiddlewareOptions
): MiddlewareHandler {
  return async (c, next) => {
    if (c.req.method !== 'GET' || options.ttlSeconds <= 0 || shouldSkipCatalogCache(c.req.path)) {
      await next()
      return undefined
    }

    const version = await readCatalogVersion(options.cacheStore)
    const cacheKey = buildCatalogCacheKey(version, c.req.url)
    const cachedBody = await options.cacheStore.get(cacheKey)

    if (cachedBody !== null) {
      c.header('Content-Type', 'application/json; charset=UTF-8')
      c.header('Cache-Control', options.cacheControl)
      c.header('X-Cache', 'HIT')
      return c.body(cachedBody, 200)
    }

    await next()
    if (c.res.status !== 200) {
      return undefined
    }

    const contentType = c.res.headers.get('content-type') ?? ''
    if (!contentType.includes('application/json')) {
      return undefined
    }

    const bodyText = await c.res.clone().text()
    await options.cacheStore.set(cacheKey, bodyText, options.ttlSeconds)
    if (!c.res.headers.has('Cache-Control')) {
      c.res.headers.set('Cache-Control', options.cacheControl)
    }
    c.res.headers.set('X-Cache', 'MISS')
    return undefined
  }
}

export function createCatalogInvalidationMiddleware(cacheStore: ICacheStore): MiddlewareHandler {
  return async (c, next) => {
    await next()
    if (MUTATION_METHODS.has(c.req.method) && c.res.status >= 200 && c.res.status < 300) {
      await invalidateCatalogCache(cacheStore)
    }
  }
}

export function createNoStoreMiddleware(
  cacheControl = PRIVATE_NO_STORE_CACHE_CONTROL
): MiddlewareHandler {
  return async (c, next) => {
    await next()
    if (!c.res.headers.has('Cache-Control')) {
      c.res.headers.set('Cache-Control', cacheControl)
    }
  }
}
