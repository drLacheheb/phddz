import { describe, expect, it, vi } from 'vitest'

import type { FileByteRange, StoredFileStream } from '../../../src/application/ports'
import {
  buildAttachmentDownloadResponse,
  buildPdfFileResponse,
  PRIVATE_PDF_CACHE_CONTROL,
  PUBLIC_PDF_CACHE_CONTROL
} from '../../../src/presentation/http/responses/buildPdfFileResponse'

const SAMPLE_BYTES = new TextEncoder().encode('%PDF-1.7\n0123456789abcdef\n%%EOF')
const UPDATED_AT = new Date('2026-01-15T12:00:00.000Z')

function createStreamOpener(bytes: Uint8Array) {
  return vi.fn((range?: FileByteRange): Promise<StoredFileStream | null> => {
    const slice = range ? bytes.slice(range.start, range.end + 1) : bytes.slice()
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(slice)
        controller.close()
      }
    })
    return Promise.resolve({ stream, contentLength: slice.byteLength })
  })
}

describe('buildPdfFileResponse and buildAttachmentDownloadResponse', () => {
  it('sets strong ETag, RFC 5987 Content-Disposition, caching, and returns 304 on match', async () => {
    const req = new Request('http://localhost/api/exams/abc/file')
    const res = await buildPdfFileResponse(req, {
      bytes: SAMPLE_BYTES,
      downloadFilename: 'USTHB_2026_AI_Coeff3_EN.pdf',
      updatedAt: UPDATED_AT,
      canonicalPath: '/exams/usthb-ai-2026-coeff-3-abc',
      disposition: 'inline',
      cacheControl: PUBLIC_PDF_CACHE_CONTROL
    })

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('application/pdf')
    expect(res.headers.get('content-disposition')).toBe(
      'inline; filename="USTHB_2026_AI_Coeff3_EN.pdf"; filename*=UTF-8\'\'USTHB_2026_AI_Coeff3_EN.pdf'
    )
    expect(res.headers.get('accept-ranges')).toBe('bytes')
    expect(res.headers.get('cache-control')).toBe(PUBLIC_PDF_CACHE_CONTROL)
    expect(res.headers.get('last-modified')).toBe(UPDATED_AT.toUTCString())
    expect(res.headers.get('x-phddz-canonical-path')).toBe('/exams/usthb-ai-2026-coeff-3-abc')
    const etag = res.headers.get('etag')
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/)

    const conditionalReq = new Request('http://localhost/api/exams/abc/file', {
      headers: { 'If-None-Match': `W/${etag ?? ''}` }
    })
    const notModified = await buildPdfFileResponse(conditionalReq, {
      bytes: SAMPLE_BYTES,
      downloadFilename: 'USTHB_2026_AI_Coeff3_EN.pdf',
      updatedAt: UPDATED_AT,
      disposition: 'inline',
      cacheControl: PUBLIC_PDF_CACHE_CONTROL
    })
    expect(notModified.status).toBe(304)
  })

  it('skips opening storage streams on 304, HEAD, and 416 while streaming exact byte ranges on 206', async () => {
    const etag = '"0123456789abcdef0123456789abcdef"'
    const openStream = createStreamOpener(SAMPLE_BYTES)
    const baseOptions = {
      sizeBytes: SAMPLE_BYTES.byteLength,
      etag,
      openStream,
      downloadFilename: 'exam.pdf',
      updatedAt: UPDATED_AT,
      disposition: 'inline' as const,
      cacheControl: PRIVATE_PDF_CACHE_CONTROL,
      noIndex: true
    }

    const notModified = await buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { 'If-None-Match': etag } }),
      baseOptions
    )
    expect(notModified.status).toBe(304)
    expect(notModified.headers.get('x-robots-tag')).toBe('noindex, nofollow')

    const headRes = await buildPdfFileResponse(
      new Request('http://localhost/file', { method: 'HEAD' }),
      baseOptions
    )
    expect(headRes.status).toBe(200)
    expect(headRes.headers.get('content-length')).toBe(String(SAMPLE_BYTES.byteLength))
    expect((await headRes.arrayBuffer()).byteLength).toBe(0)

    const badRangeRes = await buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { Range: 'bytes=999-1200' } }),
      baseOptions
    )
    expect(badRangeRes.status).toBe(416)
    expect(openStream).not.toHaveBeenCalled()

    const partialRes = await buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { Range: 'bytes=0-7', 'If-Range': etag } }),
      baseOptions
    )
    expect(partialRes.status).toBe(206)
    expect(await partialRes.text()).toBe('%PDF-1.7')
    expect(openStream).toHaveBeenCalledWith({ start: 0, end: 7 })

    const suffixRes = await buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { Range: 'bytes=-5' } }),
      baseOptions
    )
    expect(suffixRes.status).toBe(206)
    expect(await suffixRes.text()).toBe('%%EOF')

    const mismatchedIfRange = await buildPdfFileResponse(
      new Request('http://localhost/file', {
        headers: { Range: 'bytes=0-7', 'If-Range': '"stale-etag"' }
      }),
      baseOptions
    )
    expect(mismatchedIfRange.status).toBe(200)
    expect(await mismatchedIfRange.text()).toBe(new TextDecoder().decode(SAMPLE_BYTES))
  })

  it('hardens untrusted attachment downloads with sandbox CSP, no-store, noindex, and streamed ranges', async () => {
    const openStream = createStreamOpener(SAMPLE_BYTES)
    const res = await buildAttachmentDownloadResponse(
      new Request('http://localhost/api/admin/submissions/1/files/2'),
      {
        sizeBytes: SAMPLE_BYTES.byteLength,
        openStream,
        contentType: 'application/pdf',
        downloadFilename: 'raw_scan.pdf'
      }
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="raw_scan.pdf"; filename*=UTF-8\'\'raw_scan.pdf'
    )
    expect(res.headers.get('content-security-policy')).toBe('sandbox')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(res.headers.get('accept-ranges')).toBe('bytes')

    const partial = await buildAttachmentDownloadResponse(
      new Request('http://localhost/api/admin/submissions/1/files/2', {
        headers: { Range: 'bytes=0-3' }
      }),
      {
        sizeBytes: SAMPLE_BYTES.byteLength,
        openStream,
        contentType: 'application/pdf',
        downloadFilename: 'raw_scan.pdf'
      }
    )
    expect(partial.status).toBe(206)
    expect(await partial.text()).toBe('%PDF')
    expect(openStream).toHaveBeenLastCalledWith({ start: 0, end: 3 })
  })
})
