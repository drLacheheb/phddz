import { mkdirSync } from 'node:fs'
import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

import { env } from '../config/env'
import { schema } from './schema'

export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>

function isPostgresUrl(databaseUrl: string): boolean {
  return databaseUrl.startsWith('postgres://') || databaseUrl.startsWith('postgresql://')
}

function resolvePgliteDataDir(databaseUrl: string): string {
  const raw = databaseUrl.startsWith('file:') ? databaseUrl.slice('file:'.length) : databaseUrl
  if (raw === ':memory:' || raw === 'memory://' || raw.length === 0) {
    return 'memory://'
  }
  const resolved = path.resolve(raw)
  mkdirSync(path.dirname(resolved), { recursive: true })
  return resolved
}

function createDatabaseConnection(databaseUrl: string): {
  db: AppDatabase
  close: () => Promise<void>
} {
  if (isPostgresUrl(databaseUrl)) {
    const sqlClient = postgres(databaseUrl)
    return {
      db: drizzlePostgres(sqlClient, { schema }),
      close: () => sqlClient.end()
    }
  }

  const pgliteClient = new PGlite(resolvePgliteDataDir(databaseUrl))
  return {
    db: drizzlePglite(pgliteClient, { schema }),
    close: () => pgliteClient.close()
  }
}

const connection = createDatabaseConnection(env.databaseUrl)

export const db: AppDatabase = connection.db
export const closeDatabase = connection.close
export * from './schema'
