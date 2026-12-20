import { defineMiddleware } from 'nitro'
import { toResponse } from 'nitro/h3'

import {
  COMPRESSION_MIN_BYTES,
  type CompressionEncoding,
  isCompressionEligibleResponse,
  mergeVaryAcceptEncoding,
  negotiateAcceptEncoding
} from '@/lib/compression-policy'
import { compressBody } from '@/lib/compression-stream.server'

interface ThresholdReadResult {
  chunks: Uint8Array[]
  totalBytes: number
  eof: boolean
}

function hasKnownSmallContentLength(response: Response, extraHeaders: Headers): boolean {
  const raw = extraHeaders.get('content-length') ?? response.headers.get('content-length')
  if (!raw) {
    return false
  }
  const length = Number(raw)
  return Number.isFinite(length) && length < COMPRESSION_MIN_BYTES
}

function withVaryAcceptEncoding(response: Response, extraHeaders: Headers): Response {
  const currentVary = extraHeaders.get('vary') ?? response.headers.get('vary')
  const nextVary = mergeVaryAcceptEncoding(currentVary)
  if (extraHeaders.has('vary')) {
    extraHeaders.set('vary', nextVary)
    return response
  }
  try {
    response.headers.set('vary', nextVary)
    return response
  } catch {
    const headers = new Headers(response.headers)
    headers.set('vary', nextVary)
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    })
  }
}

function buildCompressedHeaders(
  response: Response,
  extraHeaders: Headers,
  encoding: CompressionEncoding
): Headers {
  const headers = new Headers(response.headers)
  const vary = mergeVaryAcceptEncoding(extraHeaders.get('vary') ?? headers.get('vary'))
  headers.set('vary', vary)
  headers.set('content-encoding', encoding)
  headers.delete('content-length')
  extraHeaders.delete('content-length')
  if (extraHeaders.has('vary')) {
    extraHeaders.set('vary', vary)
  }
  const etag = headers.get('etag')
  if (etag && !etag.startsWith('W/')) {
    headers.set('etag', `W/${etag}`)
  }
  return headers
}

async function readThresholdPrefix(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  minBytes: number
): Promise<ThresholdReadResult> {
  const chunks: Uint8Array[] = []
  let totalBytes = 0
  while (totalBytes < minBytes) {
    const { done, value } = await reader.read()
    if (done) {
      return { chunks, totalBytes, eof: true }
    }
    if (value.byteLength > 0) {
      chunks.push(value)
      totalBytes += value.byteLength
    }
  }
  return { chunks, totalBytes, eof: false }
}

function concatUint8Arrays(
  chunks: readonly Uint8Array[],
  totalBytes: number
): Uint8Array<ArrayBuffer> {
  const merged = new Uint8Array(new ArrayBuffer(totalBytes))
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return merged
}

async function maybeCompressResponse(
  response: Response,
  encoding: CompressionEncoding,
  extraHeaders: Headers
): Promise<Response> {
  if (!response.body || hasKnownSmallContentLength(response, extraHeaders)) {
    return withVaryAcceptEncoding(response, extraHeaders)
  }
  const reader = response.body.getReader()
  const prefix = await readThresholdPrefix(reader, COMPRESSION_MIN_BYTES)
  if (prefix.eof && prefix.totalBytes < COMPRESSION_MIN_BYTES) {
    const rawBody =
      prefix.totalBytes > 0 ? concatUint8Arrays(prefix.chunks, prefix.totalBytes) : null
    const updated = withVaryAcceptEncoding(response, extraHeaders)
    return new Response(rawBody, {
      status: updated.status,
      statusText: updated.statusText,
      headers: updated.headers
    })
  }
  const headers = buildCompressedHeaders(response, extraHeaders, encoding)
  const compressedStream = compressBody(encoding, prefix.chunks, reader)
  return new Response(compressedStream, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

export default defineMiddleware(async (event, next) => {
  const raw = await next()
  if (typeof raw === 'symbol' || raw instanceof Error) {
    return raw
  }
  const response = raw instanceof Response ? raw : await toResponse(raw, event)
  const extraHeaders = event.res.headers
  if (!isCompressionEligibleResponse(event.req.method, response, extraHeaders)) {
    return response
  }
  const encoding = negotiateAcceptEncoding(event.req.headers.get('accept-encoding'))
  if (!encoding) {
    return withVaryAcceptEncoding(response, extraHeaders)
  }
  return maybeCompressResponse(response, encoding, extraHeaders)
})
