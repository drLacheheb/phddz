import type { APIRoute } from 'astro'

import { getApiBaseUrl } from '../../../lib/api'

function buildForwardHeaders(request: Request, clientAddress: string): Headers {
  const headers = new Headers()
  const contentType = request.headers.get('content-type')
  if (contentType) {
    headers.set('content-type', contentType)
  }
  const contentLength = request.headers.get('content-length')
  if (contentLength) {
    headers.set('content-length', contentLength)
  }
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    headers.set('x-forwarded-for', forwardedFor)
  } else if (clientAddress) {
    headers.set('x-forwarded-for', clientAddress)
  }
  return headers
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const upstreamUrl = `${getApiBaseUrl()}/api/submissions`
  try {
    const body = await request.arrayBuffer()
    const upstream = await fetch(upstreamUrl, {
      method: 'POST',
      headers: buildForwardHeaders(request, clientAddress),
      body
    })

    const responseHeaders = new Headers({
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    })
    const retryAfter = upstream.headers.get('retry-after')
    if (retryAfter) {
      responseHeaders.set('Retry-After', retryAfter)
    }

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: responseHeaders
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
