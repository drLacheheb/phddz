import type { APIRoute } from 'astro'
import { SUBMISSION_MAX_JSON_REQUEST_BYTES, SUBMISSION_MAX_REQUEST_BYTES } from 'contracts'

import { getApiBaseUrl } from '../../../lib/api'

class ProxyBodyTooLargeError extends Error {}

function jsonErrorResponse(status: number, error: string): Response {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  })
}

function resolveRequestSizeLimit(contentType: string): number | null {
  const lower = contentType.toLowerCase()
  if (lower.includes('multipart/form-data')) {
    return SUBMISSION_MAX_REQUEST_BYTES
  }
  if (lower.includes('application/json')) {
    return SUBMISSION_MAX_JSON_REQUEST_BYTES
  }
  return null
}

function concatChunks(chunks: readonly Uint8Array[], totalBytes: number): Uint8Array<ArrayBuffer> {
  const merged = new Uint8Array(new ArrayBuffer(totalBytes))
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<Uint8Array<ArrayBuffer>> {
  const rawLength = request.headers.get('content-length')
  if (rawLength) {
    const parsed = Number(rawLength)
    if (Number.isFinite(parsed) && parsed > maxBytes) {
      throw new ProxyBodyTooLargeError()
    }
  }
  if (!request.body) {
    return new Uint8Array(new ArrayBuffer(0))
  }

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0

  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    totalBytes += value.byteLength
    if (totalBytes > maxBytes) {
      await reader.cancel().catch(() => undefined)
      throw new ProxyBodyTooLargeError()
    }
    chunks.push(value)
  }

  return concatChunks(chunks, totalBytes)
}

function buildForwardHeaders(request: Request, clientAddress: string, byteLength: number): Headers {
  const headers = new Headers()
  const contentType = request.headers.get('content-type')
  if (contentType) {
    headers.set('content-type', contentType)
  }
  headers.set('content-length', String(byteLength))
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    headers.set('x-forwarded-for', forwardedFor)
  } else if (clientAddress) {
    headers.set('x-forwarded-for', clientAddress)
  }
  return headers
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const contentType = request.headers.get('content-type') ?? ''
  const maxBytes = resolveRequestSizeLimit(contentType)
  if (maxBytes === null) {
    return jsonErrorResponse(400, 'Expected multipart/form-data or application/json submission')
  }

  let body: Uint8Array<ArrayBuffer>
  try {
    body = await readBoundedBody(request, maxBytes)
  } catch (error: unknown) {
    if (error instanceof ProxyBodyTooLargeError) {
      return jsonErrorResponse(413, 'Total upload size exceeds the 50 MB limit')
    }
    return jsonErrorResponse(400, 'Invalid submission payload')
  }

  const upstreamUrl = `${getApiBaseUrl()}/api/submissions`
  try {
    const upstream = await fetch(upstreamUrl, {
      method: 'POST',
      headers: buildForwardHeaders(request, clientAddress, body.byteLength),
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
    return jsonErrorResponse(502, 'Archive API is unavailable')
  }
}
