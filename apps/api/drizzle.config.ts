import { existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'

import { defineConfig } from 'drizzle-kit'

for (const candidate of [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env')
]) {
  if (existsSync(candidate)) {
    process.loadEnvFile(candidate)
    break
  }
}

const databaseUrl = process.env.DATABASE_URL ?? '../../data/pglite'
const isPostgresUrl =
  databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')

let resolvedUrl = databaseUrl
if (!isPostgresUrl) {
  const rawPath = databaseUrl.startsWith('file:') ? databaseUrl.slice('file:'.length) : databaseUrl
  resolvedUrl = path.resolve(rawPath)
  mkdirSync(path.dirname(resolvedUrl), { recursive: true })
}

export default defineConfig({
  schema: './src/infrastructure/db/schema.ts',
  out: './src/infrastructure/db/migrations',
  dialect: 'postgresql',
  ...(isPostgresUrl ? {} : { driver: 'pglite' as const }),
  dbCredentials: {
    url: resolvedUrl
  }
})
