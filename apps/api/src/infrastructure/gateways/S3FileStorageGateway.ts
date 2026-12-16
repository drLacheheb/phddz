import { createHash } from 'node:crypto'

import { AwsClient } from 'aws4fetch'
import type { StorageBucket } from 'contracts'

import type {
  FileByteRange,
  IFileStorageGateway,
  SaveFileInput,
  StoredFileMetadata,
  StoredFileStat,
  StoredFileStream
} from '../../application/ports'
import { assertValidStorageKey } from './storageKeyValidation'

export interface S3FileStorageConfig {
  endpoint: string
  bucket: string
  region: string
  accessKeyId: string
  secretAccessKey: string
  keyPrefix?: string | undefined
  autoCreateBucket?: boolean | undefined
  fetchFn?: typeof fetch | undefined
}

const HTTP_NOT_FOUND = 404
const HTTP_CONFLICT = 409
const HTTP_OK = 200
const DEFAULT_CONTENT_TYPE = 'application/octet-stream'

function normalizeEndpoint(endpoint: string): string {
  return endpoint.trim().replace(/\/+$/, '')
}

function normalizeKeyPrefix(prefix: string | undefined): string {
  return (prefix ?? '').trim().replace(/^\/+|\/+$/g, '')
}

function createEmptyStream(): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.close()
    }
  })
}

function createBytesStream(bytes: Uint8Array): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      if (bytes.byteLength > 0) {
        controller.enqueue(bytes)
      }
      controller.close()
    }
  })
}

function parseContentLength(raw: string | null, fallback = 0): number {
  if (!raw) {
    return fallback
  }
  const parsed = Number(raw)
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback
}

function parseLastModified(raw: string | null): Date | undefined {
  if (!raw) {
    return undefined
  }
  const parsed = new Date(raw)
  return Number.isNaN(parsed.getTime()) ? undefined : parsed
}

function normalizeS3Etag(rawEtag: string | null, fallbackKey: string): string {
  const cleaned = rawEtag?.trim().replace(/^W\//i, '').trim() ?? ''
  if (cleaned.length > 0) {
    const unquoted = cleaned.replace(/^"+|"+$/g, '')
    if (unquoted.length > 0) {
      return `"${unquoted}"`
    }
  }
  const digest = createHash('sha256').update(fallbackKey).digest('hex').slice(0, 32)
  return `"${digest}"`
}

async function formatHttpFailure(operation: string, response: Response): Promise<Error> {
  const details = (await response.text().catch(() => '')).trim()
  const suffix = details.length > 0 ? `: ${details.slice(0, 200)}` : ''
  return new Error(`S3 ${operation} failed with status ${String(response.status)}${suffix}`)
}

export class S3FileStorageGateway implements IFileStorageGateway {
  private readonly client: AwsClient
  private readonly endpoint: string
  private readonly s3Bucket: string
  private readonly keyPrefix: string
  private readonly autoCreateBucket: boolean
  private readonly fetchFn: typeof fetch

  constructor(config: S3FileStorageConfig) {
    this.endpoint = normalizeEndpoint(config.endpoint)
    this.s3Bucket = config.bucket.trim()
    this.keyPrefix = normalizeKeyPrefix(config.keyPrefix)
    this.autoCreateBucket = config.autoCreateBucket ?? false
    this.fetchFn = config.fetchFn ?? globalThis.fetch
    this.client = new AwsClient({
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
      region: config.region,
      service: 's3'
    })
  }

  private buildBucketUrl(): string {
    return `${this.endpoint}/${encodeURIComponent(this.s3Bucket)}`
  }

  private buildObjectUrl(bucket: StorageBucket, storageKey: string): string {
    assertValidStorageKey(storageKey)
    const segments = [this.keyPrefix, bucket, storageKey].filter((segment) => segment.length > 0)
    const encodedPath = segments.map((segment) => encodeURIComponent(segment)).join('/')
    return `${this.buildBucketUrl()}/${encodedPath}`
  }

  private async sendSignedRequest(url: string, init: RequestInit): Promise<Response> {
    const signedRequest = await this.client.sign(url, init)
    return this.fetchFn(signedRequest)
  }

  private async ensureBucketExists(): Promise<void> {
    const response = await this.sendSignedRequest(this.buildBucketUrl(), { method: 'PUT' })
    if (response.ok || response.status === HTTP_CONFLICT) {
      return
    }
    throw await formatHttpFailure('createBucket', response)
  }

  private async putObject(
    url: string,
    content: Uint8Array,
    contentType: string
  ): Promise<Response> {
    return this.sendSignedRequest(url, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(content.byteLength)
      },
      body: new Uint8Array(content)
    })
  }

  async save(input: SaveFileInput): Promise<StoredFileMetadata> {
    const { bucket, storageKey, content } = input
    const trimmedType = input.contentType?.trim()
    const contentType = trimmedType && trimmedType.length > 0 ? trimmedType : DEFAULT_CONTENT_TYPE
    const objectUrl = this.buildObjectUrl(bucket, storageKey)
    let response = await this.putObject(objectUrl, content, contentType)

    if (response.status === HTTP_NOT_FOUND && this.autoCreateBucket) {
      const errorBody = await response.text().catch(() => '')
      if (errorBody.includes('NoSuchBucket')) {
        await this.ensureBucketExists()
        response = await this.putObject(objectUrl, content, contentType)
      } else {
        throw new Error(`S3 save failed with status 404: ${errorBody.slice(0, 200)}`)
      }
    }

    if (!response.ok) {
      throw await formatHttpFailure('save', response)
    }

    return {
      storageKey,
      bucket,
      sizeBytes: content.byteLength
    }
  }

  async read(bucket: StorageBucket, storageKey: string): Promise<Uint8Array | null> {
    const response = await this.sendSignedRequest(this.buildObjectUrl(bucket, storageKey), {
      method: 'GET'
    })

    if (response.status === HTTP_NOT_FOUND) {
      return null
    }
    if (!response.ok) {
      throw await formatHttpFailure('read', response)
    }

    return new Uint8Array(await response.arrayBuffer())
  }

  async stat(bucket: StorageBucket, storageKey: string): Promise<StoredFileStat | null> {
    const response = await this.sendSignedRequest(this.buildObjectUrl(bucket, storageKey), {
      method: 'HEAD'
    })

    if (response.status === HTTP_NOT_FOUND) {
      return null
    }
    if (!response.ok) {
      throw await formatHttpFailure('stat', response)
    }

    const sizeBytes = parseContentLength(response.headers.get('content-length'))
    const lastModified = parseLastModified(response.headers.get('last-modified'))
    const fallbackKey = `${bucket}:${storageKey}:${String(sizeBytes)}:${lastModified?.toISOString() ?? ''}`
    return {
      sizeBytes,
      etag: normalizeS3Etag(response.headers.get('etag'), fallbackKey),
      lastModified
    }
  }

  async readStream(
    bucket: StorageBucket,
    storageKey: string,
    range?: FileByteRange
  ): Promise<StoredFileStream | null> {
    const headers: Record<string, string> = range
      ? { Range: `bytes=${String(range.start)}-${String(range.end)}` }
      : {}
    const response = await this.sendSignedRequest(this.buildObjectUrl(bucket, storageKey), {
      method: 'GET',
      headers
    })

    if (response.status === HTTP_NOT_FOUND) {
      return null
    }
    if (!response.ok) {
      throw await formatHttpFailure('readStream', response)
    }

    if (range && response.status === HTTP_OK) {
      const fullBytes = new Uint8Array(await response.arrayBuffer())
      const slice = fullBytes.slice(range.start, range.end + 1)
      return { stream: createBytesStream(slice), contentLength: slice.byteLength }
    }

    const fallbackLength = range ? Math.max(0, range.end - range.start + 1) : 0
    return {
      stream: response.body ?? createEmptyStream(),
      contentLength: parseContentLength(response.headers.get('content-length'), fallbackLength)
    }
  }

  async delete(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    const response = await this.sendSignedRequest(this.buildObjectUrl(bucket, storageKey), {
      method: 'DELETE'
    })

    if (response.status === HTTP_NOT_FOUND) {
      return false
    }
    if (!response.ok) {
      throw await formatHttpFailure('delete', response)
    }

    return true
  }

  async exists(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    const response = await this.sendSignedRequest(this.buildObjectUrl(bucket, storageKey), {
      method: 'HEAD'
    })

    if (response.status === HTTP_NOT_FOUND) {
      return false
    }
    if (!response.ok) {
      throw await formatHttpFailure('exists', response)
    }

    return true
  }
}
