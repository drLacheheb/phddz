import type { H3Event } from 'nitro'
import { assertMethod, getRouterParam, proxyRequest } from 'nitro/h3'

import { getApiBaseUrl } from '@/lib/api.server'
import {
  NO_STORE_CACHE_CONTROL,
  PUBLIC_CATALOG_CACHE_CONTROL,
  PUBLIC_SEARCH_CACHE_CONTROL
} from '@/lib/cache-control'

export function notFoundApiJson(): Response {
  return Response.json(
    { error: 'Not found' },
    { status: 404, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } }
  )
}

function readDecodedParam(event: H3Event, name: string): string | null {
  try {
    const value = getRouterParam(event, name, { decode: true })
    return value && value.length > 0 ? value : null
  } catch {
    return null
  }
}

function applyJsonCacheControl(event: H3Event, upstream: Response, fallbackCacheControl: string) {
  if (upstream.status >= 400) {
    event.res.headers.set('cache-control', NO_STORE_CACHE_CONTROL)
    return
  }
  if (upstream.status !== 304 && !upstream.headers.has('cache-control')) {
    event.res.headers.set('cache-control', fallbackCacheControl)
  }
}

async function proxyJsonTarget(event: H3Event, upstreamPath: string, fallbackCacheControl: string) {
  try {
    return await proxyRequest(event, `${getApiBaseUrl()}${upstreamPath}`, {
      filterHeaders: ['cookie', 'authorization'],
      fetchOptions: { signal: event.req.signal },
      onResponse: (proxyEvent, upstream) => {
        applyJsonCacheControl(proxyEvent, upstream, fallbackCacheControl)
      }
    })
  } catch {
    return Response.json(
      { error: 'Archive API is unavailable' },
      { status: 502, headers: { 'Cache-Control': NO_STORE_CACHE_CONTROL } }
    )
  }
}

export function proxyPublicJsonEvent(
  event: H3Event,
  upstreamPath: string,
  fallbackCacheControl = PUBLIC_CATALOG_CACHE_CONTROL
) {
  assertMethod(event, 'GET', true)
  return proxyJsonTarget(event, upstreamPath, fallbackCacheControl)
}

export function proxyPublicSearchEvent(event: H3Event) {
  assertMethod(event, 'GET', true)
  return proxyJsonTarget(event, `/api/search${event.url.search}`, PUBLIC_SEARCH_CACHE_CONTROL)
}

export function proxyPublicCollectionEvent(
  event: H3Event,
  resource: 'exams' | 'courses' | 'materials'
) {
  assertMethod(event, 'GET', true)
  return proxyJsonTarget(event, `/api/${resource}${event.url.search}`, PUBLIC_CATALOG_CACHE_CONTROL)
}

export function proxyPublicResourceEvent(
  event: H3Event,
  resource: 'exams' | 'courses' | 'materials',
  paramName: 'id' | 'slug' = 'id'
) {
  assertMethod(event, 'GET', true)
  const value = readDecodedParam(event, paramName)
  if (!value) {
    return notFoundApiJson()
  }
  return proxyJsonTarget(
    event,
    `/api/${resource}/${encodeURIComponent(value)}`,
    PUBLIC_CATALOG_CACHE_CONTROL
  )
}
