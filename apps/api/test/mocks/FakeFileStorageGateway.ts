import { createHash } from 'node:crypto'

import type { StorageBucket } from 'contracts'

import type {
  FileByteRange,
  IFileStorageGateway,
  SaveFileInput,
  StoredFileMetadata,
  StoredFileStat,
  StoredFileStream
} from '../../src/application/ports'

interface FakeStoredObject {
  bytes: Uint8Array
  contentType: string
  etag: string
  lastModified: Date
}

function computeDigestEtag(bytes: Uint8Array): string {
  const digest = createHash('sha256').update(bytes).digest('hex').slice(0, 32)
  return `"${digest}"`
}

export class FakeFileStorageGateway implements IFileStorageGateway {
  private readonly files = new Map<string, FakeStoredObject>()

  private key(bucket: StorageBucket, storageKey: string): string {
    return `${bucket}:${storageKey}`
  }

  save(input: SaveFileInput): Promise<StoredFileMetadata> {
    const { bucket, storageKey, content } = input
    const trimmedType = input.contentType?.trim()
    const contentType =
      trimmedType && trimmedType.length > 0 ? trimmedType : 'application/octet-stream'
    this.files.set(this.key(bucket, storageKey), {
      bytes: content,
      contentType,
      etag: computeDigestEtag(content),
      lastModified: new Date()
    })
    return Promise.resolve({
      storageKey,
      bucket,
      sizeBytes: content.byteLength
    })
  }

  read(bucket: StorageBucket, storageKey: string): Promise<Uint8Array | null> {
    return Promise.resolve(this.files.get(this.key(bucket, storageKey))?.bytes ?? null)
  }

  stat(bucket: StorageBucket, storageKey: string): Promise<StoredFileStat | null> {
    const entry = this.files.get(this.key(bucket, storageKey))
    if (!entry) {
      return Promise.resolve(null)
    }
    return Promise.resolve({
      sizeBytes: entry.bytes.byteLength,
      etag: entry.etag,
      lastModified: entry.lastModified
    })
  }

  readStream(
    bucket: StorageBucket,
    storageKey: string,
    range?: FileByteRange
  ): Promise<StoredFileStream | null> {
    const entry = this.files.get(this.key(bucket, storageKey))
    if (!entry) {
      return Promise.resolve(null)
    }
    const slice = range ? entry.bytes.slice(range.start, range.end + 1) : entry.bytes.slice()
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        if (slice.byteLength > 0) {
          controller.enqueue(slice)
        }
        controller.close()
      }
    })
    return Promise.resolve({ stream, contentLength: slice.byteLength })
  }

  delete(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    return Promise.resolve(this.files.delete(this.key(bucket, storageKey)))
  }

  exists(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    return Promise.resolve(this.files.has(this.key(bucket, storageKey)))
  }

  getContentType(bucket: StorageBucket, storageKey: string): string | undefined {
    return this.files.get(this.key(bucket, storageKey))?.contentType
  }

  listKeys(bucket: StorageBucket): string[] {
    const prefix = `${bucket}:`
    return Array.from(this.files.keys())
      .filter((entry) => entry.startsWith(prefix))
      .map((entry) => entry.slice(prefix.length))
  }
}
