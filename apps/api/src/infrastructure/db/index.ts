import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'

import { env } from '../config/env'
import { schema } from './schema'

const client = createClient({
  url: env.databaseUrl
})

export const db = drizzle(client, { schema })
export * from './schema'
