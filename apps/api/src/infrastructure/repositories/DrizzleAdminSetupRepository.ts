import type { SetupAdminResultDto } from 'contracts'
import { count, sql } from 'drizzle-orm'

import type {
  CreateInitialAdminRecordInput,
  IAdminSetupRepository
} from '../../application/ports/IAdminSetupRepository'
import type { AppDatabase } from '../db'
import { accounts, users } from '../db/schema'

const INITIAL_SETUP_LOCK_KEY = 420_001

export class DrizzleAdminSetupRepository implements IAdminSetupRepository {
  private readonly database: AppDatabase

  constructor(database: AppDatabase) {
    this.database = database
  }

  async hasAnyUser(): Promise<boolean> {
    const rows = await this.database.select({ total: count() }).from(users)
    return (rows[0]?.total ?? 0) > 0
  }

  async createInitialAdminIfEmpty(
    input: CreateInitialAdminRecordInput
  ): Promise<SetupAdminResultDto | null> {
    return this.database.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(${INITIAL_SETUP_LOCK_KEY})`)

      const rows = await tx.select({ total: count() }).from(users)
      if ((rows[0]?.total ?? 0) > 0) {
        return null
      }

      await tx.insert(users).values({
        id: input.userId,
        email: input.email,
        name: input.name,
        role: 'admin',
        emailVerified: true,
        createdAt: input.now,
        updatedAt: input.now
      })

      await tx.insert(accounts).values({
        id: input.accountId,
        accountId: input.userId,
        providerId: 'credential',
        userId: input.userId,
        password: input.passwordHash,
        createdAt: input.now,
        updatedAt: input.now
      })

      return {
        id: input.userId,
        email: input.email,
        name: input.name
      }
    })
  }
}
