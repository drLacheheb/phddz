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

const databaseUrl = process.env.DATABASE_URL ?? 'file:../../data/phddz.db'

if (databaseUrl.startsWith('file:')) {
  const filePath = databaseUrl.slice('file:'.length)
  if (filePath.length > 0 && filePath !== ':memory:') {
    mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true })
  }
}

export default defineConfig({
  schema: './src/infrastructure/db/schema.ts',
  out: './src/infrastructure/db/migrations',
  dialect: 'sqlite',
  dbCredentials: {
    url: databaseUrl
  }
})
