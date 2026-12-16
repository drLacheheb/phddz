import { describe, expect, it } from 'vitest'

import {
  createFileStorageGateway,
  LocalFileStorageGateway,
  type S3FileStorageConfig,
  S3FileStorageGateway
} from '../../../src/infrastructure/gateways'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7 s3 sample')
const SAMPLE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

interface RecordedCall {
  method: string
  url: string
  headers: Headers
  body: Uint8Array
}

interface FakeS3Object {
  bytes: Uint8Array
  contentType: string
  etag: string
  lastModified: string
}

function handleGetObject(stored: FakeS3Object | undefined, rangeHeader: string | null): Response {
  if (!stored) {
    return new Response(null, { status: 404 })
  }
  const baseHeaders = {
    'Content-Type': stored.contentType,
    ETag: stored.etag,
    'Last-Modified': stored.lastModified
  }
  const match = rangeHeader ? /^bytes=(\d+)-(\d+)$/.exec(rangeHeader) : null
  if (match) {
    const start = Number(match[1])
    const end = Math.min(Number(match[2]), stored.bytes.byteLength - 1)
    const slice = stored.bytes.slice(start, end + 1)
    return new Response(slice, {
      status: 206,
      headers: {
        ...baseHeaders,
        'Content-Length': String(slice.byteLength),
        'Content-Range': `bytes ${String(start)}-${String(end)}/${String(stored.bytes.byteLength)}`
      }
    })
  }
  return new Response(new Uint8Array(stored.bytes), {
    status: 200,
    headers: { ...baseHeaders, 'Content-Length': String(stored.bytes.byteLength) }
  })
}

function handleObjectRequest(params: {
  objects: Map<string, FakeS3Object>
  request: Request
  objectPath: string
  body: Uint8Array
}): Response {
  const { objects, request, objectPath, body } = params
  switch (request.method) {
    case 'PUT':
      objects.set(objectPath, {
        bytes: body,
        contentType: request.headers.get('content-type') ?? 'application/octet-stream',
        etag: '"0123456789abcdef0123456789abcdef"',
        lastModified: 'Thu, 15 Jan 2026 12:00:00 GMT'
      })
      return new Response(null, { status: 200 })
    case 'GET':
      return handleGetObject(objects.get(objectPath), request.headers.get('range'))
    case 'HEAD': {
      const stored = objects.get(objectPath)
      if (!stored) {
        return new Response(null, { status: 404 })
      }
      return new Response(null, {
        status: 200,
        headers: {
          'Content-Length': String(stored.bytes.byteLength),
          'Content-Type': stored.contentType,
          ETag: stored.etag,
          'Last-Modified': stored.lastModified
        }
      })
    }
    case 'DELETE':
      return new Response(null, { status: objects.delete(objectPath) ? 204 : 404 })
    default:
      return new Response('Method Not Allowed', { status: 405 })
  }
}

function createFakeS3Fetch(options: { initialBucketMissing?: boolean } = {}) {
  const objects = new Map<string, FakeS3Object>()
  const calls: RecordedCall[] = []
  let bucketExists = !options.initialBucketMissing

  const fetchFn: typeof fetch = async (input) => {
    const request = input instanceof Request ? input : new Request(input)
    const body = new Uint8Array(await request.arrayBuffer())
    calls.push({ method: request.method, url: request.url, headers: request.headers, body })

    const parsedUrl = new URL(request.url)
    const pathSegments = parsedUrl.pathname.split('/').filter(Boolean)

    if (request.method === 'PUT' && pathSegments.length === 1) {
      bucketExists = true
      return new Response(null, { status: 200 })
    }
    if (!bucketExists) {
      return new Response('<Error><Code>NoSuchBucket</Code></Error>', { status: 404 })
    }
    return handleObjectRequest({ objects, request, objectPath: parsedUrl.pathname, body })
  }

  return { fetchFn, calls, objects }
}

function createGateway(
  overrides: Partial<S3FileStorageConfig> = {},
  fakeOptions: { initialBucketMissing?: boolean } = {}
) {
  const fake = createFakeS3Fetch(fakeOptions)
  const gateway = new S3FileStorageGateway({
    endpoint: 'http://rustfs:9000/',
    bucket: 'phddz',
    region: 'us-east-1',
    accessKeyId: 'test-access-key',
    secretAccessKey: 'test-secret-key',
    fetchFn: fake.fetchFn,
    ...overrides
  })
  return { gateway, ...fake }
}

describe('S3FileStorageGateway', () => {
  it('signs SigV4 requests, preserves content types, and isolates buckets', async () => {
    const { gateway, calls } = createGateway({ keyPrefix: '/archive/' })

    const saved = await gateway.save({
      bucket: 'published',
      storageKey: 'exam-42.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })
    await gateway.save({
      bucket: 'inbox',
      storageKey: 'scan-1.png',
      content: SAMPLE_PNG,
      contentType: 'image/png'
    })
    const loaded = await gateway.read('published', 'exam-42.pdf')
    const deleted = await gateway.delete('published', 'exam-42.pdf')

    expect(saved).toEqual({
      bucket: 'published',
      storageKey: 'exam-42.pdf',
      sizeBytes: SAMPLE_PDF.byteLength
    })
    expect(new TextDecoder().decode(loaded ?? undefined)).toBe('%PDF-1.7 s3 sample')
    expect(await gateway.exists('inbox', 'exam-42.pdf')).toBe(false)
    expect(deleted).toBe(true)
    expect(await gateway.read('published', 'exam-42.pdf')).toBeNull()

    expect(calls[0]?.url).toBe('http://rustfs:9000/phddz/archive/published/exam-42.pdf')
    expect(calls[0]?.headers.get('authorization')).toMatch(
      /^AWS4-HMAC-SHA256 Credential=test-access-key\//
    )
    expect(calls[0]?.headers.get('content-type')).toBe('application/pdf')
    expect(calls[1]?.headers.get('content-type')).toBe('image/png')
  })

  it('stats via HEAD and streams requested byte ranges from S3', async () => {
    const { gateway, calls } = createGateway()
    await gateway.save({
      bucket: 'published',
      storageKey: 'exam-42.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })

    const stat = await gateway.stat('published', 'exam-42.pdf')
    const partial = await gateway.readStream('published', 'exam-42.pdf', { start: 0, end: 7 })

    expect(stat?.sizeBytes).toBe(SAMPLE_PDF.byteLength)
    expect(stat?.etag).toBe('"0123456789abcdef0123456789abcdef"')
    expect(stat?.lastModified?.toUTCString()).toBe('Thu, 15 Jan 2026 12:00:00 GMT')
    expect(partial?.contentLength).toBe(8)
    expect(await new Response(partial?.stream).text()).toBe('%PDF-1.7')
    expect(calls[1]?.method).toBe('HEAD')
    expect(calls[2]?.headers.get('range')).toBe('bytes=0-7')
  })

  it('auto-creates a missing bucket and retries upload when autoCreateBucket is enabled', async () => {
    const { gateway, calls } = createGateway(
      { autoCreateBucket: true },
      { initialBucketMissing: true }
    )

    const saved = await gateway.save({
      bucket: 'published',
      storageKey: 'exam-new.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })

    expect(saved.sizeBytes).toBe(SAMPLE_PDF.byteLength)
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      'PUT /phddz/published/exam-new.pdf',
      'PUT /phddz',
      'PUT /phddz/published/exam-new.pdf'
    ])
  })

  it('throws on NoSuchBucket when autoCreateBucket is disabled', async () => {
    const { gateway } = createGateway({ autoCreateBucket: false }, { initialBucketMissing: true })

    await expect(
      gateway.save({ bucket: 'published', storageKey: 'exam-new.pdf', content: SAMPLE_PDF })
    ).rejects.toThrow('S3 save failed with status 404')
  })

  it('rethrows unexpected 5xx server errors across all S3 operations', async () => {
    const failingFetch: typeof fetch = () =>
      Promise.resolve(new Response('Internal Error', { status: 500 }))
    const { gateway } = createGateway({ fetchFn: failingFetch })

    await expect(gateway.read('published', 'exam-1.pdf')).rejects.toThrow(
      'S3 read failed with status 500'
    )
    await expect(gateway.stat('published', 'exam-1.pdf')).rejects.toThrow(
      'S3 stat failed with status 500'
    )
    await expect(gateway.readStream('published', 'exam-1.pdf')).rejects.toThrow(
      'S3 readStream failed with status 500'
    )
    await expect(gateway.exists('published', 'exam-1.pdf')).rejects.toThrow(
      'S3 exists failed with status 500'
    )
    await expect(gateway.delete('published', 'exam-1.pdf')).rejects.toThrow(
      'S3 delete failed with status 500'
    )
  })

  it.each(['../escape.pdf', 'nested/file.pdf', '..\\escape.pdf'])(
    'rejects unsafe storage key %s before sending network requests',
    async (unsafeKey) => {
      const { gateway, calls } = createGateway()

      await expect(
        gateway.save({ bucket: 'inbox', storageKey: unsafeKey, content: SAMPLE_PDF })
      ).rejects.toThrow('Invalid storage key')
      expect(calls).toHaveLength(0)
    }
  )
})

describe('createFileStorageGateway', () => {
  it('returns LocalFileStorageGateway when driver is local and S3FileStorageGateway when s3', () => {
    const localGateway = createFileStorageGateway({
      driver: 'local',
      storageRoot: '/tmp/phddz-local-test',
      s3: {
        endpoint: undefined,
        bucket: undefined,
        region: 'auto',
        accessKeyId: undefined,
        secretAccessKey: undefined,
        keyPrefix: '',
        autoCreateBucket: false
      }
    })
    const s3Gateway = createFileStorageGateway({
      driver: 's3',
      storageRoot: '/tmp/phddz-local-test',
      s3: {
        endpoint: 'https://example.r2.cloudflarestorage.com',
        bucket: 'phddz',
        region: 'auto',
        accessKeyId: 'key',
        secretAccessKey: 'secret',
        keyPrefix: '',
        autoCreateBucket: false
      }
    })

    expect(localGateway).toBeInstanceOf(LocalFileStorageGateway)
    expect(s3Gateway).toBeInstanceOf(S3FileStorageGateway)
  })

  it('throws a clear error listing all missing S3 variables when driver is s3', () => {
    expect(() =>
      createFileStorageGateway({
        driver: 's3',
        storageRoot: '/tmp/phddz-local-test',
        s3: {
          endpoint: undefined,
          bucket: 'phddz',
          region: 'auto',
          accessKeyId: undefined,
          secretAccessKey: undefined,
          keyPrefix: '',
          autoCreateBucket: false
        }
      })
    ).toThrow('S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY')
  })
})
