import type { APIRoute } from 'astro'

import { getApiBaseUrl } from '../../../../../../lib/api'

const FORWARDED_HEADERS = [
  'content-type',
  'content-disposition',
  'content-length',
  'x-content-type-options',
  'cache-control'
] as const

export const GET: APIRoute = async ({ params, url }) => {
  const id = params.id ?? ''
  const sheetId = params.sheetId ?? ''
  const upstreamUrl = `${getApiBaseUrl()}/api/courses/${encodeURIComponent(id)}/sheets/${encodeURIComponent(sheetId)}/file${url.search}`

  try {
    const upstream = await fetch(upstreamUrl)
    const headers = new Headers()
    for (const headerName of FORWARDED_HEADERS) {
      const value = upstream.headers.get(headerName)
      if (value) {
        headers.set(headerName, value)
      }
    }
    headers.set('X-Robots-Tag', 'noindex, nofollow')
    return new Response(upstream.body, { status: upstream.status, headers })
  } catch {
    return new Response(JSON.stringify({ error: 'Archive API is unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })
  }
}
