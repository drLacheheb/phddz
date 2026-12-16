import type { StorageBucket } from 'contracts'

export interface StoredFileMetadata {
  storageKey: string
  bucket: StorageBucket
  sizeBytes: number
}

export interface SaveFileInput {
  bucket: StorageBucket
  storageKey: string
  content: Uint8Array
  contentType?: string | undefined
}

export interface FileByteRange {
  start: number
  end: number
}

export interface StoredFileStat {
  sizeBytes: number
  etag: string
  lastModified?: Date | undefined
}

export interface StoredFileStream {
  stream: ReadableStream<Uint8Array>
  contentLength: number
}

export interface IFileStorageGateway {
  save(input: SaveFileInput): Promise<StoredFileMetadata>
  read(bucket: StorageBucket, storageKey: string): Promise<Uint8Array | null>
  stat(bucket: StorageBucket, storageKey: string): Promise<StoredFileStat | null>
  readStream(
    bucket: StorageBucket,
    storageKey: string,
    range?: FileByteRange
  ): Promise<StoredFileStream | null>
  delete(bucket: StorageBucket, storageKey: string): Promise<boolean>
  exists(bucket: StorageBucket, storageKey: string): Promise<boolean>
}
