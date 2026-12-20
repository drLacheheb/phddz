import { createMiddleware } from '@tanstack/react-start'
import { getRequest, setResponseHeader } from '@tanstack/react-start/server'

import {
  NO_STORE_CACHE_CONTROL,
  PUBLIC_CATALOG_CACHE_CONTROL,
  PUBLIC_SEARCH_CACHE_CONTROL
} from '@/lib/cache-control'

const SERVER_FN_BASE = process.env.TSS_SERVER_FN_BASE ?? '/_serverFn/'

function isDirectServerFnRequest(): boolean {
  return new URL(getRequest().url).pathname.startsWith(SERVER_FN_BASE)
}

function createPublicCacheMiddleware(cacheControl: string) {
  return createMiddleware({ type: 'function' }).server(async ({ next }) => {
    const result = await next()
    if (isDirectServerFnRequest()) {
      const isMissing = 'result' in result && result.result === null
      setResponseHeader('cache-control', isMissing ? NO_STORE_CACHE_CONTROL : cacheControl)
    }
    return result
  })
}

export const publicCatalogCacheMiddleware = createPublicCacheMiddleware(
  PUBLIC_CATALOG_CACHE_CONTROL
)

export const publicSearchCacheMiddleware = createPublicCacheMiddleware(PUBLIC_SEARCH_CACHE_CONTROL)
