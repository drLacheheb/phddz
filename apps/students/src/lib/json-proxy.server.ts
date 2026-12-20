import { getApiBaseUrl } from '@/lib/api.server'
import {
  NO_STORE_CACHE_CONTROL,
  PUBLIC_CATALOG_CACHE_CONTROL,
  PUBLIC_SEARCH_CACHE_CONTROL
} from '@/lib/cache-control'

export { PUBLIC_SEARCH_CACHE_CONTROL as PUBLIC_SEARCH_PROXY_CACHE_CONTROL }

const FORWARDED_JSON_REQUEST_HEADERS = ['accept', 'if-none-match', 'if-modified-since'] as const

const FORWARDED_JSON_RESPONSE_HEADERS = [
  'content-type',
  'content-length',
  'etag',
  'last-modified',
  'cache-control',
  'x-content-type-options'
] as const

function pickJsonRequestHeaders(request: Request): Headers {
  const headers = new Headers()
  for (const name of FORWARDED_JSON_REQUEST_HEADERS) {
    const value = request.headers.get(name)
    if (value) {
      headers.set(name, value)
    }
  }
  return headers
}

function buildJsonResponseHeaders(upstream: Response, fallbackCacheControl: string): Headers {
  const headers = new Headers()
  for (const name of FORWARDED_JSON_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name)
    if (value) {
      headers.set(name, value)
    }
  }
  if (upstream.status >= 400) {
    headers.set('cache-control', NO_STORE_CACHE_CONTROL)
  } else if (upstream.status !== 304 && !headers.has('cache-control')) {
    headers.set('cache-control', fallbackCacheControl)
  }
  return headers
}

export async function proxyPublicJson(
  request: Request,
  upstreamPath: string,
  fallbackCacheControl = PUBLIC_CATALOG_CACHE_CONTROL
): Promise<Response> {
  const method = request.method.toUpperCase() === 'HEAD' ? 'HEAD' : 'GET'
  try {
    const upstream = await fetch(`${getApiBaseUrl()}${upstreamPath}`, {
      method,
      signal: request.signal,
      headers: pickJsonRequestHeaders(request)
    })
    const headers = buildJsonResponseHeaders(upstream, fallbackCacheControl)
    const emptyBody = method === 'HEAD' || upstream.status === 204 || upstream.status === 304
    if (emptyBody) {
      await upstream.body?.cancel()
    }
    return new Response(emptyBody ? null : upstream.body, {
      status: upstream.status,
      headers
    })
  } catch {
    return new Response(JSON.stringify({ error: 'Archive API is unavailable' }), {
      status: 502,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': NO_STORE_CACHE_CONTROL
      }
    })
  }
}
