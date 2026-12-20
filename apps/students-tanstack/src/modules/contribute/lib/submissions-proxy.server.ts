import { SUBMISSION_MAX_JSON_REQUEST_BYTES, SUBMISSION_MAX_REQUEST_BYTES } from 'contracts'

import { getSiteBaseUrl } from '@/lib/api'
import { getApiBaseUrl } from '@/lib/api.server'
import { resolveTrustedClientAddress } from '@/modules/contribute/lib/client-address.server'

class ProxyBodyTooLargeError extends Error {}

interface BufferedSubmissionBody {
  stream: ReadableStream<Uint8Array>
  totalBytes: number
}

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
  const type = contentType.split(';', 1)[0]?.trim().toLowerCase()
  if (type === 'multipart/form-data') {
    return SUBMISSION_MAX_REQUEST_BYTES
  }
  if (type === 'application/json') {
    return SUBMISSION_MAX_JSON_REQUEST_BYTES
  }
  return null
}

// This Nitro route runs outside TanStack Start's server-function CSRF middleware.
function isAllowedSubmission(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site')
  if (site !== null && site !== 'same-origin' && site !== 'none') {
    return false
  }
  const origin = request.headers.get('origin')
  if (origin === null) {
    return true // Non-browser clients may omit both headers.
  }
  // Never derive the trusted origin from Host or forwarded headers.
  const siteUrl = URL.parse(getSiteBaseUrl())
  return Boolean(siteUrl && /^https?:$/.test(siteUrl.protocol) && origin === siteUrl.origin)
}

function createReplayStream(chunks: readonly Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(chunk)
      }
      controller.close()
    }
  })
}

async function readBoundedBody(
  request: Request,
  maxBytes: number
): Promise<BufferedSubmissionBody> {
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
  return { stream: createReplayStream(chunks), totalBytes }
}

function buildForwardHeaders(
  request: Request,
  clientAddress: string | undefined,
  byteLength: number
): Headers {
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

async function readValidatedSubmissionBody(
  request: Request
): Promise<BufferedSubmissionBody | Response> {
  const encoding = request.headers.get('content-encoding')
  if (encoding && encoding.toLowerCase() !== 'identity') {
    return jsonErrorResponse(415, 'Compressed submissions are not supported')
  }
  const maxBytes = resolveRequestSizeLimit(request.headers.get('content-type') ?? '')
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

async function forwardSubmission(
  request: Request,
  peerIp: string | undefined,
  body: BufferedSubmissionBody
): Promise<Response> {
  const clientAddress = await resolveTrustedClientAddress(request, peerIp)
  try {
    const init: RequestInit & { duplex: 'half' } = {
      method: 'POST',
      signal: request.signal,
      headers: buildForwardHeaders(request, clientAddress, body.totalBytes),
      body: body.stream,
      duplex: 'half'
    }
    const upstream = await fetch(`${getApiBaseUrl()}/api/submissions`, init)
    const headers = new Headers({
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    })
    const retryAfter = upstream.headers.get('retry-after')
    if (retryAfter) {
      headers.set('Retry-After', retryAfter)
    }
    return new Response(await upstream.text(), { status: upstream.status, headers })
  } catch {
    return jsonErrorResponse(502, 'Archive API is unavailable')
  }
}

export async function handleSubmissionProxyRequest(
  request: Request,
  peerIp: string | undefined
): Promise<Response> {
  if (!isAllowedSubmission(request)) {
    return jsonErrorResponse(403, 'Cross-origin submissions are forbidden')
  }
  const body = await readValidatedSubmissionBody(request)
  if (body instanceof Response) {
    return body
  }
  return forwardSubmission(request, peerIp, body)
}
