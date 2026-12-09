import type { StorageBucket } from 'contracts'

export interface StoredFileMetadata {
  storageKey: string
  bucket: StorageBucket
  sizeBytes: number
}

export interface IFileStorageGateway {
  save(bucket: StorageBucket, storageKey: string, content: Uint8Array): Promise<StoredFileMetadata>
  read(bucket: StorageBucket, storageKey: string): Promise<Uint8Array | null>
  delete(bucket: StorageBucket, storageKey: string): Promise<boolean>
  exists(bucket: StorageBucket, storageKey: string): Promise<boolean>
}
