import { randomUUID } from 'node:crypto'
import process from 'node:process'

import { hashPassword } from 'better-auth/crypto'
import { eq } from 'drizzle-orm'

import { accounts, closeDatabase, getDatabase, users } from './index'

const MIN_PASSWORD_LENGTH = 8

function readSeedCredentials(): { email: string; password: string; name: string } {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD
  const name = process.env.ADMIN_NAME?.trim() ?? 'PhDDZ Admin'

  if (!email || !password) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD environment variables before seeding.')
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must be at least ${String(MIN_PASSWORD_LENGTH)} characters.`)
  }

  return { email, password, name }
}

async function seedAdmin(): Promise<void> {
  const db = getDatabase()
  const { email, password, name } = readSeedCredentials()
  const existing = await db.select().from(users).where(eq(users.email, email)).limit(1)

  if (existing.length > 0) {
    console.info(`Admin account already exists for ${email}`)
    return
  }

  const now = new Date()
  const userId = randomUUID()
  const passwordHash = await hashPassword(password)

  await db.insert(users).values({
    id: userId,
    email,
    name,
    role: 'admin',
    emailVerified: true,
    createdAt: now,
    updatedAt: now
  })

  await db.insert(accounts).values({
    id: randomUUID(),
    accountId: userId,
    providerId: 'credential',
    userId,
    password: passwordHash,
    createdAt: now,
    updatedAt: now
  })

  console.info(`Provisioned admin account for ${email}`)
}

async function main(): Promise<void> {
  try {
    await seedAdmin()
  } catch (error: unknown) {
    console.error(error instanceof Error ? error.message : 'Failed to provision admin account')
    process.exitCode = 1
  } finally {
    await closeDatabase()
  }
}

void main()
