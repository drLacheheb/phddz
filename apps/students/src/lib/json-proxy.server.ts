import { getApiBaseUrl } from '@/lib/api.server'

const PUBLIC_CATALOG_PROXY_CACHE_CONTROL =
  'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'

export const PUBLIC_SEARCH_PROXY_CACHE_CONTROL =
  'public, max-age=0, s-maxage=120, stale-while-revalidate=600'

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
    headers.set('cache-control', 'no-store')
  } else if (upstream.status !== 304 && !headers.has('cache-control')) {
    headers.set('cache-control', fallbackCacheControl)
  }
  return headers
}

export async function proxyPublicJson(
  request: Request,
  upstreamPath: string,
  fallbackCacheControl = PUBLIC_CATALOG_PROXY_CACHE_CONTROL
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
        'Cache-Control': 'no-store'
      }
    })
  }
}
