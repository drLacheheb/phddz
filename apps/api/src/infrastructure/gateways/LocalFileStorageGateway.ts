import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, mkdir, readFile, stat, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { Readable } from 'node:stream'

import type { StorageBucket } from 'contracts'

import type {
  FileByteRange,
  IFileStorageGateway,
  SaveFileInput,
  StoredFileMetadata,
  StoredFileStat,
  StoredFileStream
} from '../../application/ports'
import { env } from '../config/env'
import { assertValidStorageKey } from './storageKeyValidation'

function isFileNotFoundError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'ENOENT'
  )
}

function createEmptyStream(): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.close()
    }
  })
}

function computeStatEtag(fingerprint: string): string {
  const digest = createHash('sha256').update(fingerprint).digest('hex').slice(0, 32)
  return `"${digest}"`
}

export class LocalFileStorageGateway implements IFileStorageGateway {
  private readonly rootDir: string

  constructor(rootDir = env.storageRoot) {
    this.rootDir = path.resolve(rootDir)
  }

  private resolveSafePath(bucket: StorageBucket, storageKey: string): string {
    assertValidStorageKey(storageKey)

    const bucketRoot = path.resolve(this.rootDir, bucket)
    const targetPath = path.resolve(bucketRoot, storageKey)

    if (!targetPath.startsWith(`${bucketRoot}${path.sep}`)) {
      throw new Error(`Resolved path escapes bucket boundary: ${storageKey}`)
    }

    return targetPath
  }

  private async statRegularFile(targetPath: string, storageKey: string) {
    try {
      const info = await stat(targetPath)
      if (!info.isFile()) {
        throw new Error(`Storage path is not a regular file: ${storageKey}`)
      }
      return info
    } catch (error: unknown) {
      if (isFileNotFoundError(error)) {
        return null
      }
      throw error
    }
  }

  async save(input: SaveFileInput): Promise<StoredFileMetadata> {
    const { bucket, storageKey, content } = input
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

  async stat(bucket: StorageBucket, storageKey: string): Promise<StoredFileStat | null> {
    const targetPath = this.resolveSafePath(bucket, storageKey)
    const info = await this.statRegularFile(targetPath, storageKey)
    if (!info) {
      return null
    }

    const fingerprint = `${bucket}:${storageKey}:${String(info.size)}:${String(info.mtimeMs)}:${String(info.ino)}`
    return {
      sizeBytes: info.size,
      etag: computeStatEtag(fingerprint),
      lastModified: info.mtime
    }
  }

  async readStream(
    bucket: StorageBucket,
    storageKey: string,
    range?: FileByteRange
  ): Promise<StoredFileStream | null> {
    const targetPath = this.resolveSafePath(bucket, storageKey)
    const info = await this.statRegularFile(targetPath, storageKey)
    if (!info) {
      return null
    }

    if (info.size === 0) {
      return { stream: createEmptyStream(), contentLength: 0 }
    }

    const start = range?.start ?? 0
    const end = Math.min(range?.end ?? info.size - 1, info.size - 1)
    if (start < 0 || start > end) {
      return { stream: createEmptyStream(), contentLength: 0 }
    }

    const nodeStream = createReadStream(targetPath, { start, end })
    return {
      stream: Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>,
      contentLength: end - start + 1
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
