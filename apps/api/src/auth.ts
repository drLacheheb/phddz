import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { betterAuth } from 'better-auth'

import { cacheStore } from './container'
import { env } from './infrastructure/config/env'
import { getDatabase } from './infrastructure/db'
import { accounts, sessions, users, verifications } from './infrastructure/db/schema'

const RATE_LIMIT_WINDOW_SECONDS = 60
const DEFAULT_RATE_LIMIT_MAX = 30
const LOGIN_RATE_LIMIT_MAX = 5
const AUTH_STORAGE_PREFIX = 'phddz:auth:'

const hasRedisSecondaryStorage = Boolean(env.redisUrl && env.redisUrl.trim().length > 0)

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
  ...(hasRedisSecondaryStorage
    ? {
        secondaryStorage: {
          get: (key) => cacheStore.get(`${AUTH_STORAGE_PREFIX}${key}`),
          getAndDelete: (key) => cacheStore.getAndDelete(`${AUTH_STORAGE_PREFIX}${key}`),
          increment: async (key, ttlSeconds) =>
            (await cacheStore.increment(`${AUTH_STORAGE_PREFIX}${key}`, ttlSeconds * 1000)).count,
          set: (key, value, ttl) => cacheStore.set(`${AUTH_STORAGE_PREFIX}${key}`, value, ttl),
          delete: (key) => cacheStore.delete(`${AUTH_STORAGE_PREFIX}${key}`)
        },
        session: {
          storeSessionInDatabase: true
        }
      }
    : {}),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true
  },
  rateLimit: {
    enabled: true,
    storage: hasRedisSecondaryStorage ? 'secondary-storage' : 'memory',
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
