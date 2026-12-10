import type { IFileStorageGateway } from '../../application/ports'
import { env, type S3StorageEnvConfig, type StorageDriver } from '../config/env'
import { LocalFileStorageGateway } from './LocalFileStorageGateway'
import { S3FileStorageGateway } from './S3FileStorageGateway'

export interface FileStorageFactoryOptions {
  driver: StorageDriver
  storageRoot: string
  s3: S3StorageEnvConfig
  fetchFn?: typeof fetch | undefined
}

function resolveRequiredS3Config(s3: S3StorageEnvConfig) {
  const { endpoint, bucket, accessKeyId, secretAccessKey } = s3
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) {
    const missing = [
      !endpoint ? 'S3_ENDPOINT' : null,
      !bucket ? 'S3_BUCKET' : null,
      !accessKeyId ? 'S3_ACCESS_KEY_ID' : null,
      !secretAccessKey ? 'S3_SECRET_ACCESS_KEY' : null
    ].filter((name): name is string => name !== null)
    throw new Error(
      `Missing required S3 environment variables for STORAGE_DRIVER=s3: ${missing.join(', ')}`
    )
  }

  return {
    endpoint,
    bucket,
    region: s3.region,
    accessKeyId,
    secretAccessKey,
    keyPrefix: s3.keyPrefix,
    autoCreateBucket: s3.autoCreateBucket
  }
}

export function createFileStorageGateway(
  options: FileStorageFactoryOptions = {
    driver: env.storageDriver,
    storageRoot: env.storageRoot,
    s3: env.s3
  }
): IFileStorageGateway {
  if (options.driver === 'local') {
    return new LocalFileStorageGateway(options.storageRoot)
  }

  const required = resolveRequiredS3Config(options.s3)
  return new S3FileStorageGateway({
    ...required,
    fetchFn: options.fetchFn
  })
}
