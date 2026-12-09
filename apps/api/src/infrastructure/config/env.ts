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
const DEFAULT_DATABASE_URL = 'file:../../data/phddz.db'
const DEFAULT_AUTH_SECRET = 'development_secret_only_change_in_production_key_1234'
const DEFAULT_AUTH_URL = 'http://localhost:5173'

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

function parsePort(rawPort: string | undefined): number {
  const parsed = Number(rawPort)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : DEFAULT_PORT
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

export const env = {
  port: parsePort(process.env.PORT),
  allowedOrigins: parseAllowedOrigins(process.env.ALLOWED_ORIGINS),
  databaseUrl: process.env.DATABASE_URL ?? DEFAULT_DATABASE_URL,
  storageRoot: process.env.STORAGE_ROOT ?? path.resolve(process.cwd(), '../../storage'),
  betterAuthSecret: process.env.BETTER_AUTH_SECRET ?? DEFAULT_AUTH_SECRET,
  betterAuthUrl: process.env.BETTER_AUTH_URL ?? DEFAULT_AUTH_URL
} as const
