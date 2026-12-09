import { access, mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

import type { StorageBucket } from 'contracts'

import type { IFileStorageGateway, StoredFileMetadata } from '../../application/ports'
import { env } from '../config/env'

const SAFE_STORAGE_KEY_PATTERN = /^[a-zA-Z0-9._-]+$/

function isFileNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  )
}

export class LocalFileStorageGateway implements IFileStorageGateway {
  private readonly rootDir: string

  constructor(rootDir = env.storageRoot) {
    this.rootDir = path.resolve(rootDir)
  }

  private resolveSafePath(bucket: StorageBucket, storageKey: string): string {
    if (!SAFE_STORAGE_KEY_PATTERN.test(storageKey) || storageKey.includes('..')) {
      throw new Error(`Invalid storage key: ${storageKey}`)
    }

    const bucketRoot = path.resolve(this.rootDir, bucket)
    const targetPath = path.resolve(bucketRoot, storageKey)

    if (!targetPath.startsWith(`${bucketRoot}${path.sep}`)) {
      throw new Error(`Resolved path escapes bucket boundary: ${storageKey}`)
    }

    return targetPath
  }

  async save(
    bucket: StorageBucket,
    storageKey: string,
    content: Uint8Array
  ): Promise<StoredFileMetadata> {
    const targetPath = this.resolveSafePath(bucket, storageKey)
    await mkdir(path.dirname(targetPath), { recursive: true })
    await writeFile(targetPath, content)

    return {
      storageKey,
      bucket,
      sizeBytes: content.byteLength
    }
  }

  async read(bucket: StorageBucket, storageKey: string): Promise<Uint8Array | null> {
    const targetPath = this.resolveSafePath(bucket, storageKey)
    try {
      const buffer = await readFile(targetPath)
      return new Uint8Array(buffer)
    } catch (error: unknown) {
      if (isFileNotFoundError(error)) {
        return null
      }
      throw error
    }
  }

  async delete(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(bucket, storageKey)
    try {
      await unlink(targetPath)
      return true
    } catch (error: unknown) {
      if (isFileNotFoundError(error)) {
        return false
      }
      throw error
    }
  }

  async exists(bucket: StorageBucket, storageKey: string): Promise<boolean> {
    const targetPath = this.resolveSafePath(bucket, storageKey)
    try {
      await access(targetPath)
      return true
    } catch (error: unknown) {
      if (isFileNotFoundError(error)) {
        return false
      }
      throw error
    }
  }
}
