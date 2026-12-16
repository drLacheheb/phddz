import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import process from 'node:process'

import type { PGlite as PGliteInstance } from '@electric-sql/pglite'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzlePostgres } from 'drizzle-orm/postgres-js'
import { migrate as migratePostgres } from 'drizzle-orm/postgres-js/migrator'
import postgres from 'postgres'

import { env } from '../config/env'
import { schema } from './schema'

export type AppDatabase = PgDatabase<PgQueryResultHKT, typeof schema>

interface DatabaseConnection {
  db: AppDatabase
  migrate: (migrationsFolder: string) => Promise<void>
  close: () => Promise<void>
}

interface PgliteModule {
  PGlite: new (dataDir: string) => PGliteInstance
}

interface DrizzlePgliteModule {
  drizzle: (client: PGliteInstance, config: { schema: typeof schema }) => AppDatabase
}

interface DrizzlePgliteMigratorModule {
  migrate: (db: AppDatabase, config: { migrationsFolder: string }) => Promise<void>
}

const nodeRequire = createRequire(import.meta.url)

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

function createPgliteConnection(databaseUrl: string): DatabaseConnection {
  const { PGlite } = nodeRequire('@electric-sql/pglite') as PgliteModule
  const { drizzle: drizzlePglite } = nodeRequire('drizzle-orm/pglite') as DrizzlePgliteModule
  const pgliteClient = new PGlite(resolvePgliteDataDir(databaseUrl))
  const db = drizzlePglite(pgliteClient, { schema })
  return {
    db,
    migrate: async (migrationsFolder) => {
      const { migrate: migratePglite } = nodeRequire(
        'drizzle-orm/pglite/migrator'
      ) as DrizzlePgliteMigratorModule
      await migratePglite(db, { migrationsFolder })
    },
    close: () => pgliteClient.close()
  }
}

const POSTGRES_IDLE_TIMEOUT_SECONDS = 20
const POSTGRES_CONNECT_TIMEOUT_SECONDS = 10
const POSTGRES_MAX_LIFETIME_SECONDS = 1800
export const MIGRATION_ADVISORY_LOCK_KEY = 74281931

export async function runWithAdvisoryLock(
  acquireLock: () => Promise<void>,
  releaseLock: () => Promise<void>,
  task: () => Promise<void>
): Promise<void> {
  await acquireLock()
  try {
    await task()
  } finally {
    await releaseLock()
  }
}

async function runPostgresMigrations(databaseUrl: string, migrationsFolder: string): Promise<void> {
  const migrationSql = postgres(databaseUrl, {
    max: 1,
    idle_timeout: POSTGRES_IDLE_TIMEOUT_SECONDS,
    connect_timeout: POSTGRES_CONNECT_TIMEOUT_SECONDS
  })
  try {
    await runWithAdvisoryLock(
      async () => {
        await migrationSql`SELECT pg_advisory_lock(${MIGRATION_ADVISORY_LOCK_KEY})`
      },
      async () => {
        await migrationSql`SELECT pg_advisory_unlock(${MIGRATION_ADVISORY_LOCK_KEY})`
      },
      async () => {
        const migrationDb = drizzlePostgres(migrationSql, { schema })
        await migratePostgres(migrationDb, { migrationsFolder })
      }
    )
  } finally {
    await migrationSql.end()
  }
}

function createDatabaseConnection(databaseUrl: string): DatabaseConnection {
  if (isPostgresUrl(databaseUrl)) {
    const sqlClient = postgres(databaseUrl, {
      max: env.dbPoolMax,
      idle_timeout: POSTGRES_IDLE_TIMEOUT_SECONDS,
      connect_timeout: POSTGRES_CONNECT_TIMEOUT_SECONDS,
      max_lifetime: POSTGRES_MAX_LIFETIME_SECONDS
    })
    const db = drizzlePostgres(sqlClient, { schema })
    return {
      db,
      migrate: (migrationsFolder) => runPostgresMigrations(databaseUrl, migrationsFolder),
      close: () => sqlClient.end()
    }
  }

  return createPgliteConnection(databaseUrl)
}

function resolveMigrationsFolder(): string {
  const candidates = [
    path.resolve(process.cwd(), 'migrations'),
    path.resolve(process.cwd(), 'src/infrastructure/db/migrations'),
    path.resolve(process.cwd(), 'apps/api/src/infrastructure/db/migrations')
  ]
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate
    }
  }
  throw new Error(`Could not locate Drizzle migrations folder (checked: ${candidates.join(', ')})`)
}

const GLOBAL_DB_SYMBOL = Symbol.for('phddz.databaseConnection')

interface GlobalWithDatabase {
  [GLOBAL_DB_SYMBOL]?: DatabaseConnection | undefined
}

const globalForDatabase = globalThis as GlobalWithDatabase

function getOrCreateConnection(): DatabaseConnection {
  globalForDatabase[GLOBAL_DB_SYMBOL] ??= createDatabaseConnection(env.databaseUrl)
  return globalForDatabase[GLOBAL_DB_SYMBOL]
}

export function getDatabase(): AppDatabase {
  return getOrCreateConnection().db
}

export async function runDatabaseMigrations(): Promise<void> {
  const connection = getOrCreateConnection()
  await connection.migrate(resolveMigrationsFolder())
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
