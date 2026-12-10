import { describe, expect, it } from 'vitest'

import {
  createFileStorageGateway,
  LocalFileStorageGateway,
  type S3FileStorageConfig,
  S3FileStorageGateway
} from '../../../src/infrastructure/gateways'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7 s3 sample')

interface RecordedCall {
  method: string
  url: string
  headers: Headers
  body: Uint8Array
}

function handleObjectRequest(params: {
  objects: Map<string, Uint8Array>
  method: string
  objectPath: string
  body: Uint8Array
}): Response {
  const { objects, method, objectPath, body } = params
  switch (method) {
    case 'PUT':
      objects.set(objectPath, body)
      return new Response(null, { status: 200 })
    case 'GET': {
      const stored = objects.get(objectPath)
      return stored
        ? new Response(new Uint8Array(stored), { status: 200 })
        : new Response(null, { status: 404 })
    }
    case 'HEAD':
      return new Response(null, { status: objects.has(objectPath) ? 200 : 404 })
    case 'DELETE':
      return new Response(null, { status: objects.delete(objectPath) ? 204 : 404 })
    default:
      return new Response('Method Not Allowed', { status: 405 })
  }
}

function createFakeS3Fetch(options: { initialBucketMissing?: boolean } = {}) {
  const objects = new Map<string, Uint8Array>()
  const calls: RecordedCall[] = []
  let bucketExists = !options.initialBucketMissing

  const fetchFn: typeof fetch = async (input) => {
    const request = input instanceof Request ? input : new Request(input)
    const body = new Uint8Array(await request.arrayBuffer())
    calls.push({ method: request.method, url: request.url, headers: request.headers, body })

    const parsedUrl = new URL(request.url)
    const pathSegments = parsedUrl.pathname.split('/').filter(Boolean)

    // Bucket creation request: PUT /<bucket>
    if (request.method === 'PUT' && pathSegments.length === 1) {
      bucketExists = true
      return new Response(null, { status: 200 })
    }

    if (!bucketExists) {
      return new Response('<Error><Code>NoSuchBucket</Code></Error>', { status: 404 })
    }

    return handleObjectRequest({
      objects,
      method: request.method,
      objectPath: parsedUrl.pathname,
      body
    })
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
  it('signs requests with AWS SigV4 and stores, checks, reads, and deletes PDFs inside isolated prefixes', async () => {
    const { gateway, calls } = createGateway({ keyPrefix: '/archive/' })

    const saved = await gateway.save('published', 'exam-42.pdf', SAMPLE_PDF)
    const loaded = await gateway.read('published', 'exam-42.pdf')
    const existsInPublished = await gateway.exists('published', 'exam-42.pdf')
    const existsInInbox = await gateway.exists('inbox', 'exam-42.pdf')
    const deleted = await gateway.delete('published', 'exam-42.pdf')
    const afterDelete = await gateway.read('published', 'exam-42.pdf')

    expect(saved).toEqual({
      bucket: 'published',
      storageKey: 'exam-42.pdf',
      sizeBytes: SAMPLE_PDF.byteLength
    })
    expect(new TextDecoder().decode(loaded ?? undefined)).toBe('%PDF-1.7 s3 sample')
    expect(existsInPublished).toBe(true)
    expect(existsInInbox).toBe(false)
    expect(deleted).toBe(true)
    expect(afterDelete).toBeNull()

    const putCall = calls[0]
    expect(putCall?.method).toBe('PUT')
    expect(putCall?.url).toBe('http://rustfs:9000/phddz/archive/published/exam-42.pdf')
    expect(putCall?.headers.get('authorization')).toMatch(
      /^AWS4-HMAC-SHA256 Credential=test-access-key\//
    )
    expect(putCall?.headers.get('x-amz-date')).toBeTruthy()
    expect(putCall?.headers.get('content-type')).toBe('application/pdf')
  })

  it('auto-creates a missing bucket and retries upload when autoCreateBucket is enabled', async () => {
    const { gateway, calls } = createGateway(
      { autoCreateBucket: true },
      { initialBucketMissing: true }
    )

    const saved = await gateway.save('published', 'exam-new.pdf', SAMPLE_PDF)

    expect(saved.sizeBytes).toBe(SAMPLE_PDF.byteLength)
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      'PUT /phddz/published/exam-new.pdf',
      'PUT /phddz',
      'PUT /phddz/published/exam-new.pdf'
    ])
  })

  it('throws on NoSuchBucket when autoCreateBucket is disabled', async () => {
    const { gateway } = createGateway({ autoCreateBucket: false }, { initialBucketMissing: true })

    await expect(gateway.save('published', 'exam-new.pdf', SAMPLE_PDF)).rejects.toThrow(
      'S3 save failed with status 404'
    )
  })

  it('rethrows unexpected 5xx server errors instead of returning null or false', async () => {
    const failingFetch: typeof fetch = () =>
      Promise.resolve(new Response('Internal Error', { status: 500 }))
    const { gateway } = createGateway({ fetchFn: failingFetch })

    await expect(gateway.read('published', 'exam-1.pdf')).rejects.toThrow(
      'S3 read failed with status 500'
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

      await expect(gateway.save('inbox', unsafeKey, SAMPLE_PDF)).rejects.toThrow(
        'Invalid storage key'
      )
      expect(calls).toHaveLength(0)
    }
  )
})

describe('createFileStorageGateway', () => {
  it('returns LocalFileStorageGateway when driver is local', () => {
    const gateway = createFileStorageGateway({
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

    expect(gateway).toBeInstanceOf(LocalFileStorageGateway)
  })

  it('returns S3FileStorageGateway when driver is s3 with complete config', () => {
    const gateway = createFileStorageGateway({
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

    expect(gateway).toBeInstanceOf(S3FileStorageGateway)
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
