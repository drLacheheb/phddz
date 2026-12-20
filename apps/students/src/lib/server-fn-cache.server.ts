import { getRequest, setResponseHeader } from '@tanstack/react-start/server'

import { NO_STORE_CACHE_CONTROL, PUBLIC_CATALOG_CACHE_CONTROL } from '@/lib/cache-control'

const SERVER_FN_BASE = process.env.TSS_SERVER_FN_BASE ?? '/_serverFn/'

function isDirectServerFnRequest(): boolean {
  return new URL(getRequest().url).pathname.startsWith(SERVER_FN_BASE)
}

/**
 * Sets public Cache-Control headers on direct `GET /_serverFn/...` HTTP calls
 * while leaving SSR document headers untouched during HTML route renders.
 */
export async function withPublicServerFnCache<T>(
  run: () => Promise<T>,
  cacheControl = PUBLIC_CATALOG_CACHE_CONTROL
): Promise<T> {
  const result = await run()
  if (isDirectServerFnRequest()) {
    setResponseHeader('cache-control', result === null ? NO_STORE_CACHE_CONTROL : cacheControl)
  }
  return result
}
