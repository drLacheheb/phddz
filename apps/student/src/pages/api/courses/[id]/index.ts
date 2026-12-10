import type { APIRoute } from 'astro'

import { getApiBaseUrl } from '../../../../lib/api'

export const GET: APIRoute = async ({ params }) => {
  const id = params.id ?? ''
  const upstreamUrl = `${getApiBaseUrl()}/api/courses/${encodeURIComponent(id)}`
  try {
    const upstream = await fetch(upstreamUrl)
    const body = await upstream.text()
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
        'Cache-Control': 'no-cache'
      }
    })
  } catch {
    return new Response(JSON.stringify({ error: 'Archive API is unavailable' }), {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    })
  }
}
