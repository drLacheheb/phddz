import { createHash } from 'node:crypto'

import type { FileByteRange, StoredFileStream } from '../../../application/ports'
import { DomainError } from '../../../domain'

export interface BinaryStreamSource {
  sizeBytes: number
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>
}

export type PdfFileResponseOptions = (
  { bytes: Uint8Array } | (BinaryStreamSource & { etag: string })
) & {
  downloadFilename: string
  updatedAt: Date
  canonicalPath?: string | undefined
  disposition: 'inline' | 'attachment'
  cacheControl: string
  noIndex?: boolean | undefined
}

export type AttachmentDownloadOptions = ({ bytes: Uint8Array } | BinaryStreamSource) & {
  contentType: string
  downloadFilename: string
}

interface ResolvedStreamSource {
  sizeBytes: number
  etag?: string | undefined
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>
}

type ByteRangeParseResult =
  { status: 'ok'; start: number; end: number } | { status: 'unsatisfiable' } | { status: 'ignore' }

export const PUBLIC_PDF_CACHE_CONTROL = 'public, max-age=3600, stale-while-revalidate=86400'
export const PRIVATE_PDF_CACHE_CONTROL = 'private, no-cache'
export const PRIVATE_NO_STORE_CACHE_CONTROL = 'private, no-store'

export function computeStrongEtag(bytes: Uint8Array): string {
  const hash = createHash('sha256').update(bytes).digest('hex').slice(0, 32)
  return `"${hash}"`
}

export function formatContentDisposition(
  disposition: 'inline' | 'attachment',
  filename: string
): string {
  const safeAscii = filename.replace(/["\\\r\n]/g, '')
  const encodedUtf8 = encodeURIComponent(safeAscii)
  return `${disposition}; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`
}

function bytesToReadableStream(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (bytes.byteLength > 0) {
        controller.enqueue(bytes)
      }
      controller.close()
    }
  })
}

function resolveBinarySource(
  source: { bytes: Uint8Array } | (BinaryStreamSource & { etag?: string | undefined })
): ResolvedStreamSource {
  if ('bytes' in source) {
    const rawBytes = source.bytes
    return {
      sizeBytes: rawBytes.byteLength,
      etag: computeStrongEtag(rawBytes),
      openStream: (range) => {
        const slice = range ? rawBytes.slice(range.start, range.end + 1) : rawBytes.slice()
        return Promise.resolve({
          stream: bytesToReadableStream(slice),
          contentLength: slice.byteLength
        })
      }
    }
  }

  return {
    sizeBytes: source.sizeBytes,
    etag: source.etag,
    openStream: source.openStream
  }
}

function stripWeakPrefix(tag: string): string {
  const trimmed = tag.trim()
  return trimmed.startsWith('W/') ? trimmed.slice(2).trim() : trimmed
}

export function matchesIfNoneMatch(headerValue: string | null, etag: string): boolean {
  if (!headerValue) {
    return false
  }
  const trimmed = headerValue.trim()
  if (trimmed === '*') {
    return true
  }
  const normalizedTarget = stripWeakPrefix(etag)
  return trimmed.split(',').some((candidate) => stripWeakPrefix(candidate) === normalizedTarget)
}

function parseSuffixRange(rawEnd: string, totalLength: number): ByteRangeParseResult {
  const suffixLength = Number(rawEnd)
  if (!Number.isInteger(suffixLength) || suffixLength <= 0) {
    return { status: 'unsatisfiable' }
  }
  const start = Math.max(0, totalLength - suffixLength)
  return { status: 'ok', start, end: totalLength - 1 }
}

function parseStartRange(
  rawStart: string,
  rawEnd: string,
  totalLength: number
): ByteRangeParseResult {
  const start = Number(rawStart)
  if (!Number.isInteger(start) || start < 0 || start >= totalLength) {
    return { status: 'unsatisfiable' }
  }
  if (!rawEnd) {
    return { status: 'ok', start, end: totalLength - 1 }
  }
  const parsedEnd = Number(rawEnd)
  if (!Number.isInteger(parsedEnd) || parsedEnd < start) {
    return { status: 'unsatisfiable' }
  }
  return { status: 'ok', start, end: Math.min(parsedEnd, totalLength - 1) }
}

export function parseSingleByteRange(
  rangeHeader: string,
  totalLength: number
): ByteRangeParseResult {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim())
  if (!match) {
    return { status: 'ignore' }
  }
  const rawStart = match[1] ?? ''
  const rawEnd = match[2] ?? ''
  if ((!rawStart && !rawEnd) || totalLength <= 0) {
    return { status: 'unsatisfiable' }
  }
  if (!rawStart) {
    return parseSuffixRange(rawEnd, totalLength)
  }
  return parseStartRange(rawStart, rawEnd, totalLength)
}

function isIfRangeSatisfied(request: Request, etag?: string): boolean {
  const ifRange = request.headers.get('if-range')?.trim()
  if (!ifRange) {
    return true
  }
  return Boolean(etag && ifRange === etag)
}

async function openRequiredStream(
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>,
  range?: FileByteRange
): Promise<StoredFileStream> {
  const opened = await openStream(range)
  if (!opened) {
    throw new DomainError('NOT_FOUND', 'Stored file could not be found')
  }
  return opened
}

async function buildPartialRangeResponse(input: {
  isHead: boolean
  headers: Headers
  range: FileByteRange
  totalLength: number
  openStream: (range?: FileByteRange) => Promise<StoredFileStream | null>
}): Promise<Response> {
  const { isHead, headers, range, totalLength, openStream } = input
  const expectedLength = range.end - range.start + 1
  headers.set(
    'Content-Range',
    `bytes ${String(range.start)}-${String(range.end)}/${String(totalLength)}`
  )
  if (isHead) {
    headers.set('Content-Length', String(expectedLength))
    return new Response(null, { status: 206, headers })
  }

  const opened = await openRequiredStream(openStream, range)
  const contentLength = opened.contentLength > 0 ? opened.contentLength : expectedLength
  headers.set('Content-Length', String(contentLength))
  return new Response(opened.stream, { status: 206, headers })
}

async function buildRangeOrFullResponse(input: {
  request: Request
  source: ResolvedStreamSource
  headers: Headers
}): Promise<Response> {
  const { request, source, headers } = input
  const isHead = request.method.toUpperCase() === 'HEAD'
  const totalLength = source.sizeBytes
  const rangeHeader = request.headers.get('range')

  if (rangeHeader && isIfRangeSatisfied(request, source.etag)) {
    const parsedRange = parseSingleByteRange(rangeHeader, totalLength)
    if (parsedRange.status === 'unsatisfiable') {
      headers.set('Content-Range', `bytes */${String(totalLength)}`)
      headers.set('Content-Length', '0')
      return new Response(null, { status: 416, headers })
    }
    if (parsedRange.status === 'ok') {
      return buildPartialRangeResponse({
        isHead,
        headers,
        range: { start: parsedRange.start, end: parsedRange.end },
        totalLength,
        openStream: source.openStream
      })
    }
  }

  if (isHead) {
    headers.set('Content-Length', String(totalLength))
    return new Response(null, { status: 200, headers })
  }

  const opened = await openRequiredStream(source.openStream)
  const contentLength = totalLength === 0 ? 0 : opened.contentLength || totalLength
  headers.set('Content-Length', String(contentLength))
  return new Response(opened.stream, { status: 200, headers })
}

function createBasePdfHeaders(options: PdfFileResponseOptions, etag: string): Headers {
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': formatContentDisposition(options.disposition, options.downloadFilename),
    'Accept-Ranges': 'bytes',
    ETag: etag,
    'Last-Modified': options.updatedAt.toUTCString(),
    'Cache-Control': options.cacheControl,
    'X-Content-Type-Options': 'nosniff',
    'X-Phddz-Download-Filename': options.downloadFilename
  })
  if (options.canonicalPath) {
    headers.set('X-Phddz-Canonical-Path', options.canonicalPath)
  }
  if (options.noIndex) {
    headers.set('X-Robots-Tag', 'noindex, nofollow')
  }
  return headers
}

export async function buildPdfFileResponse(
  request: Request,
  options: PdfFileResponseOptions
): Promise<Response> {
  const source = resolveBinarySource(options)
  const etag = source.etag ?? '""'
  const headers = createBasePdfHeaders(options, etag)

  if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) {
    headers.delete('Content-Type')
    return new Response(null, { status: 304, headers })
  }

  return buildRangeOrFullResponse({ request, source, headers })
}

/**
 * Serves authenticated, untrusted community uploads and ZIP bundles with strict
 * attachment disposition, sandbox CSP, no-store caching, and streaming byte-range support.
 */
export async function buildAttachmentDownloadResponse(
  request: Request,
  options: AttachmentDownloadOptions
): Promise<Response> {
  const source = resolveBinarySource(options)
  const headers = new Headers({
    'Content-Type': options.contentType,
    'Content-Disposition': formatContentDisposition('attachment', options.downloadFilename),
    'Accept-Ranges': 'bytes',
    'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
    'Content-Security-Policy': 'sandbox',
    'Cache-Control': PRIVATE_NO_STORE_CACHE_CONTROL
  })

  return buildRangeOrFullResponse({ request, source, headers })
}
