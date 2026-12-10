import type { StorageBucket } from 'contracts'

import type { IFileStorageGateway, StoredFileMetadata } from '../../src/application/ports'

export class FakeFileStorageGateway implements IFileStorageGateway {
  private readonly files = new Map<string, Uint8Array>()

  private key(bucket: StorageBucket, storageKey: string): string {
    return `${bucket}:${storageKey}`
  }

  save(
    bucket: StorageBucket,
    storageKey: string,
    content: Uint8Array
  ): Promise<StoredFileMetadata> {
    this.files.set(this.key(bucket, storageKey), content)
    return Promise.resolve({
      storageKey,
      bucket,
      sizeBytes: content.byteLength
    })
  }

  read(bucket: StorageBucket, storageKey: string): Promise<Uint8Array | null> {
    return Promise.resolve(this.files.get(this.key(bucket, storageKey)) ?? null)
  }

  delete(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    return Promise.resolve(this.files.delete(this.key(bucket, storageKey)))
  }

  exists(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    return Promise.resolve(this.files.has(this.key(bucket, storageKey)))
  }

  listKeys(bucket: StorageBucket): string[] {
    const prefix = `${bucket}:`
    return Array.from(this.files.keys())
      .filter((entry) => entry.startsWith(prefix))
      .map((entry) => entry.slice(prefix.length))
  }
}
