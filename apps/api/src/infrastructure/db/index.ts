import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'

import { env } from '../config/env'
import { schema } from './schema'

function ensureLocalSqliteDir(databaseUrl: string): void {
  if (!databaseUrl.startsWith('file:')) {
    return
  }
  const filePath = databaseUrl.slice('file:'.length)
  if (filePath === ':memory:' || filePath.length === 0) {
    return
  }
  mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true })
}

ensureLocalSqliteDir(env.databaseUrl)

const client = createClient({
  url: env.databaseUrl
})

client.execute('PRAGMA foreign_keys = ON').catch((error: unknown) => {
  console.error('Failed to enable SQLite foreign keys:', error)
})

export const db = drizzle(client, { schema })
export * from './schema'
