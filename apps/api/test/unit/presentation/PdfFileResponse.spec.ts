import { describe, expect, it } from 'vitest'

import {
  buildAttachmentDownloadResponse,
  buildPdfFileResponse,
  PRIVATE_PDF_CACHE_CONTROL,
  PUBLIC_PDF_CACHE_CONTROL
} from '../../../src/presentation/http/responses/buildPdfFileResponse'

const SAMPLE_BYTES = new TextEncoder().encode('%PDF-1.7\n0123456789abcdef\n%%EOF')
const UPDATED_AT = new Date('2026-01-15T12:00:00.000Z')

describe('buildPdfFileResponse and buildAttachmentDownloadResponse', () => {
  it('sets strong ETag, RFC 5987 Content-Disposition, caching, and returns 304 on match', () => {
    const req = new Request('http://localhost/api/exams/abc/file')
    const res = buildPdfFileResponse(req, {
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
    const notModified = buildPdfFileResponse(conditionalReq, {
      bytes: SAMPLE_BYTES,
      downloadFilename: 'USTHB_2026_AI_Coeff3_EN.pdf',
      updatedAt: UPDATED_AT,
      disposition: 'inline',
      cacheControl: PUBLIC_PDF_CACHE_CONTROL
    })
    expect(notModified.status).toBe(304)
  })

  it('serves 206 byte ranges, suffix ranges, 416 unsatisfiable ranges, If-Range fallback, and HEAD', async () => {
    const firstRes = buildPdfFileResponse(new Request('http://localhost/file'), {
      bytes: SAMPLE_BYTES,
      downloadFilename: 'exam.pdf',
      updatedAt: UPDATED_AT,
      disposition: 'inline',
      cacheControl: PRIVATE_PDF_CACHE_CONTROL,
      noIndex: true
    })
    expect(firstRes.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    const etag = firstRes.headers.get('etag') ?? ''

    const partialRes = buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { Range: 'bytes=0-7', 'If-Range': etag } }),
      {
        bytes: SAMPLE_BYTES,
        downloadFilename: 'exam.pdf',
        updatedAt: UPDATED_AT,
        disposition: 'inline',
        cacheControl: PRIVATE_PDF_CACHE_CONTROL
      }
    )
    expect(partialRes.status).toBe(206)
    expect(await partialRes.text()).toBe('%PDF-1.7')

    const suffixRes = buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { Range: 'bytes=-5' } }),
      {
        bytes: SAMPLE_BYTES,
        downloadFilename: 'exam.pdf',
        updatedAt: UPDATED_AT,
        disposition: 'inline',
        cacheControl: PRIVATE_PDF_CACHE_CONTROL
      }
    )
    expect(suffixRes.status).toBe(206)
    expect(await suffixRes.text()).toBe('%%EOF')

    const mismatchedIfRange = buildPdfFileResponse(
      new Request('http://localhost/file', {
        headers: { Range: 'bytes=0-7', 'If-Range': '"stale-etag"' }
      }),
      {
        bytes: SAMPLE_BYTES,
        downloadFilename: 'exam.pdf',
        updatedAt: UPDATED_AT,
        disposition: 'inline',
        cacheControl: PRIVATE_PDF_CACHE_CONTROL
      }
    )
    expect(mismatchedIfRange.status).toBe(200)

    const badRangeRes = buildPdfFileResponse(
      new Request('http://localhost/file', { headers: { Range: 'bytes=999-1200' } }),
      {
        bytes: SAMPLE_BYTES,
        downloadFilename: 'exam.pdf',
        updatedAt: UPDATED_AT,
        disposition: 'inline',
        cacheControl: PRIVATE_PDF_CACHE_CONTROL
      }
    )
    expect(badRangeRes.status).toBe(416)

    const headRes = buildPdfFileResponse(new Request('http://localhost/file', { method: 'HEAD' }), {
      bytes: SAMPLE_BYTES,
      downloadFilename: 'exam.pdf',
      updatedAt: UPDATED_AT,
      disposition: 'inline',
      cacheControl: PRIVATE_PDF_CACHE_CONTROL
    })
    expect(headRes.status).toBe(200)
    expect(headRes.headers.get('content-length')).toBe(String(SAMPLE_BYTES.byteLength))
    expect((await headRes.arrayBuffer()).byteLength).toBe(0)
  })

  it('hardens untrusted attachment downloads with sandbox CSP, no-store, noindex, and ranges', async () => {
    const res = buildAttachmentDownloadResponse(
      new Request('http://localhost/api/admin/submissions/1/files/2'),
      {
        bytes: SAMPLE_BYTES,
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

    const partial = buildAttachmentDownloadResponse(
      new Request('http://localhost/api/admin/submissions/1/files/2', {
        headers: { Range: 'bytes=0-3' }
      }),
      {
        bytes: SAMPLE_BYTES,
        contentType: 'application/pdf',
        downloadFilename: 'raw_scan.pdf'
      }
    )
    expect(partial.status).toBe(206)
    expect(await partial.text()).toBe('%PDF')
  })
})
