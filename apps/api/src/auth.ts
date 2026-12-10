import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'

import { env } from './infrastructure/config/env'
import { getDatabase } from './infrastructure/db'
import { accounts, sessions, users, verifications } from './infrastructure/db/schema'

const RATE_LIMIT_WINDOW_SECONDS = 60
const DEFAULT_RATE_LIMIT_MAX = 30
const LOGIN_RATE_LIMIT_MAX = 5

export const auth = betterAuth({
  database: drizzleAdapter(getDatabase(), {
    provider: 'pg',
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
  rateLimit: {
    enabled: true,
    window: RATE_LIMIT_WINDOW_SECONDS,
    max: DEFAULT_RATE_LIMIT_MAX,
    customRules: {
      '/get-session': false,
      '/sign-in/email': {
        window: RATE_LIMIT_WINDOW_SECONDS,
        max: LOGIN_RATE_LIMIT_MAX
      }
    }
  },
  advanced: {
    ipAddress: {
      ipAddressHeaders: ['x-forwarded-for', 'x-real-ip']
    }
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
