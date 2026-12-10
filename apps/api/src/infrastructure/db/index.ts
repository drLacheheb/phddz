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

interface DatabaseConnection {
  db: AppDatabase
  close: () => Promise<void>
}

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

function createDatabaseConnection(databaseUrl: string): DatabaseConnection {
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

const GLOBAL_DB_SYMBOL = Symbol.for('phddz.databaseConnection')

interface GlobalWithDatabase {
  [GLOBAL_DB_SYMBOL]?: DatabaseConnection | undefined
}

const globalForDatabase = globalThis as GlobalWithDatabase

export function getDatabase(): AppDatabase {
  globalForDatabase[GLOBAL_DB_SYMBOL] ??= createDatabaseConnection(env.databaseUrl)
  return globalForDatabase[GLOBAL_DB_SYMBOL].db
}

export async function closeDatabase(): Promise<void> {
  const connection = globalForDatabase[GLOBAL_DB_SYMBOL]
  if (!connection) {
    return
  }
  globalForDatabase[GLOBAL_DB_SYMBOL] = undefined
  await connection.close()
}

export * from './schema'
