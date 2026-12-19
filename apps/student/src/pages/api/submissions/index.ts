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

async function readBoundedBody(request: Request, maxBytes: number) {
  if (Number(request.headers.get('content-length')) > maxBytes) {
    throw new ProxyBodyTooLargeError()
  }
  const reader = request.body?.getReader()
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  while (reader) {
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
  // Validate the full size before contacting the API. Replay the original chunks
  // without allocating another upload-sized array or trusting a declared length.
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk)
      }
      controller.close()
    }
  })
  return { stream, totalBytes }
}

function buildForwardHeaders(request: Request, clientAddress: string, byteLength: number): Headers {
  const headers = new Headers()
  const contentType = request.headers.get('content-type')
  if (contentType) {
    headers.set('content-type', contentType)
  }
  headers.set('content-length', String(byteLength))
  if (clientAddress) {
    headers.set('x-forwarded-for', clientAddress)
  }
  return headers
}

async function submissionBody(request: Request) {
  const encoding = request.headers.get('content-encoding')
  if (encoding && encoding.toLowerCase() !== 'identity') {
    return jsonErrorResponse(415, 'Compressed submissions are not supported')
  }
  const contentType = request.headers.get('content-type') ?? ''
  const maxBytes = resolveRequestSizeLimit(contentType)
  if (maxBytes === null) {
    return jsonErrorResponse(400, 'Expected multipart/form-data or application/json submission')
  }

  try {
    return await readBoundedBody(request, maxBytes)
  } catch (error: unknown) {
    if (error instanceof ProxyBodyTooLargeError) {
      return jsonErrorResponse(413, 'Submission exceeds the request size limit')
    }
    return jsonErrorResponse(400, 'Invalid submission payload')
  }
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const body = await submissionBody(request)
  if (body instanceof Response) {
    return body
  }
  const upstreamUrl = `${getApiBaseUrl()}/api/submissions`
  try {
    const init: RequestInit & { duplex: 'half' } = {
      method: 'POST',
      signal: request.signal,
      headers: buildForwardHeaders(request, clientAddress, body.totalBytes),
      body: body.stream,
      duplex: 'half'
    }
    const upstream = await fetch(upstreamUrl, init)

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
