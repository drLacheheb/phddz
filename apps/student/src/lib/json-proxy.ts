import { getApiBaseUrl } from './api'

export const PUBLIC_CATALOG_PROXY_CACHE_CONTROL =
  'public, max-age=0, s-maxage=300, stale-while-revalidate=3600'

export const PUBLIC_SEARCH_PROXY_CACHE_CONTROL =
  'public, max-age=0, s-maxage=120, stale-while-revalidate=600'

export async function proxyPublicJson(
  upstreamPath: string,
  fallbackCacheControl = PUBLIC_CATALOG_PROXY_CACHE_CONTROL
): Promise<Response> {
  try {
    const upstream = await fetch(`${getApiBaseUrl()}${upstreamPath}`)
    const body = await upstream.text()
    const headers = new Headers({
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
      'Cache-Control': upstream.ok
        ? (upstream.headers.get('cache-control') ?? fallbackCacheControl)
        : 'no-store'
    })
    const cacheStatus = upstream.headers.get('x-cache')
    if (cacheStatus) {
      headers.set('X-Cache', cacheStatus)
    }
    return new Response(body, { status: upstream.status, headers })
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
