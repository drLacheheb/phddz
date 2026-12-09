import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'

import { env } from './infrastructure/config/env'
import { db } from './infrastructure/db'
import { accounts, sessions, users, verifications } from './infrastructure/db/schema'

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'sqlite',
    schema: {
      user: users,
      session: sessions,
      account: accounts,
      verification: verifications
    }
  }),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true
  },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        defaultValue: 'admin',
        input: false
      }
    }
  },
  secret: env.betterAuthSecret,
  baseURL: env.betterAuthUrl,
  trustedOrigins: env.allowedOrigins
})
