import path from 'node:path'

import { PGlite } from '@electric-sql/pglite'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'

import type { AppDatabase } from '../../src/infrastructure/db'
import { schema } from '../../src/infrastructure/db/schema'

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, '../../src/infrastructure/db/migrations')

export interface TestPostgresInstance {
  db: AppDatabase
  reset: () => Promise<void>
  close: () => Promise<void>
}

export async function createTestPostgres(): Promise<TestPostgresInstance> {
  const client = new PGlite('memory://')
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder: MIGRATIONS_DIR })

  return {
    db,
    async reset() {
      await db.execute(
        sql`TRUNCATE TABLE submission_files, submissions, course_sheets, course_packs, exam_paper_materials, exam_papers, universities, materials, specialties, sessions, accounts, verifications, users CASCADE`
      )
    },
    close: () => client.close()
  }
}
