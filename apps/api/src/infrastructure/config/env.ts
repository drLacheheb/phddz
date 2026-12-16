import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const DEFAULT_PORT = 4000
const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:4321'
]
const DEFAULT_DATABASE_URL = '../../data/pglite'
const DEFAULT_AUTH_SECRET = 'development_secret_only_change_in_production_key_1234'
const DEFAULT_AUTH_URL = 'http://localhost:5173'
const DEFAULT_S3_REGION = 'auto'
const DEFAULT_DB_POOL_MAX = 20
const DEFAULT_CATALOG_CACHE_TTL_SECONDS = 300
const DEFAULT_SUBMISSION_RATE_LIMIT_MAX = 10
const DEFAULT_SUBMISSION_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000

export type StorageDriver = 'local' | 's3'

export interface S3StorageEnvConfig {
  endpoint: string | undefined
  bucket: string | undefined
  region: string
  accessKeyId: string | undefined
  secretAccessKey: string | undefined
  keyPrefix: string
  autoCreateBucket: boolean
}

function loadRootEnvFile(): void {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env')
  ]
  for (const envPath of candidates) {
    if (existsSync(envPath)) {
      process.loadEnvFile(envPath)
      return
    }
  }
}

loadRootEnvFile()

function parsePositiveInt(rawValue: string | undefined, fallback: number): number {
  const parsed = Number(rawValue)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

function parsePort(rawPort: string | undefined): number {
  return parsePositiveInt(rawPort, DEFAULT_PORT)
}

function parseAllowedOrigins(rawOrigins: string | undefined): string[] {
  if (!rawOrigins || rawOrigins.trim().length === 0) {
    return DEFAULT_ALLOWED_ORIGINS
  }
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0)
}

function parseStorageDriver(rawDriver: string | undefined): StorageDriver {
  const normalized = rawDriver?.trim().toLowerCase()
  if (!normalized || normalized === 'local') {
    return 'local'
  }
  if (normalized === 's3') {
    return 's3'
  }
  throw new Error(`Unsupported STORAGE_DRIVER "${rawDriver ?? ''}". Expected "local" or "s3".`)
}

function parseBooleanFlag(rawValue: string | undefined): boolean {
  const normalized = rawValue?.trim().toLowerCase()
  return normalized === 'true' || normalized === '1'
}

function readOptionalTrimmed(rawValue: string | undefined): string | undefined {
  const trimmed = rawValue?.trim()
  return trimmed && trimmed.length > 0 ? trimmed : undefined
}

const s3Config: S3StorageEnvConfig = {
  endpoint: readOptionalTrimmed(process.env.S3_ENDPOINT),
  bucket: readOptionalTrimmed(process.env.S3_BUCKET),
  region: readOptionalTrimmed(process.env.S3_REGION) ?? DEFAULT_S3_REGION,
  accessKeyId: readOptionalTrimmed(process.env.S3_ACCESS_KEY_ID),
  secretAccessKey: readOptionalTrimmed(process.env.S3_SECRET_ACCESS_KEY),
  keyPrefix: readOptionalTrimmed(process.env.S3_KEY_PREFIX) ?? '',
  autoCreateBucket: parseBooleanFlag(process.env.S3_AUTO_CREATE_BUCKET)
}

export const env = {
  port: parsePort(process.env.PORT),
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  databaseUrl: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  dbPoolMax: parsePositiveInt(process.env.DB_POOL_MAX, DEFAULT_DB_POOL_MAX),
  autoMigrate: parseBooleanFlag(process.env.AUTO_MIGRATE),
  redisUrl: readOptionalTrimmed(process.env.REDIS_URL),
  catalogCacheTtlSeconds: parsePositiveInt(
    process.env.CATALOG_CACHE_TTL_SECONDS,
    DEFAULT_CATALOG_CACHE_TTL_SECONDS
  ),
  storageDriver: parseStorageDriver(process.env.STORAGE_DRIVER),
  storageRoot: process.env.STORAGE_ROOT ?? path.resolve(process.cwd(), '../../storage'),
  s3: s3Config,
  betterAuthSecret: process.env.BETTER_AUTH_SECRET ?? DEFAULT_AUTH_SECRET,
  betterAuthUrl: process.env.BETTER_AUTH_URL ?? DEFAULT_AUTH_URL,
  submissionRateLimitMax: parsePositiveInt(
    process.env.SUBMISSION_RATE_LIMIT_MAX,
    DEFAULT_SUBMISSION_RATE_LIMIT_MAX
  ),
  submissionRateLimitWindowMs: parsePositiveInt(
    process.env.SUBMISSION_RATE_LIMIT_WINDOW_MS,
    DEFAULT_SUBMISSION_RATE_LIMIT_WINDOW_MS
  )
} as const
