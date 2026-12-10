import { AwsClient } from 'aws4fetch'
import type { StorageBucket } from 'contracts'

import type { IFileStorageGateway, StoredFileMetadata } from '../../application/ports'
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

function normalizeEndpoint(endpoint: string): string {
  return endpoint.trim().replace(/\/+$/, '')
}

function normalizeKeyPrefix(prefix: string | undefined): string {
  return (prefix ?? '').trim().replace(/^\/+|\/+$/g, '')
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

  private async putObject(url: string, content: Uint8Array): Promise<Response> {
    return this.sendSignedRequest(url, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(content.byteLength)
      },
      body: new Uint8Array(content)
    })
  }

  async save(
    bucket: StorageBucket,
    storageKey: string,
    content: Uint8Array
  ): Promise<StoredFileMetadata> {
    const objectUrl = this.buildObjectUrl(bucket, storageKey)
    let response = await this.putObject(objectUrl, content)

    if (response.status === HTTP_NOT_FOUND && this.autoCreateBucket) {
      const errorBody = await response.text().catch(() => '')
      if (errorBody.includes('NoSuchBucket')) {
        await this.ensureBucketExists()
        response = await this.putObject(objectUrl, content)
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
