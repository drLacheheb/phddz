import { cors } from 'hono/cors'

import { env } from '../../../infrastructure/config/env'

export const corsMiddleware = cors({
  origin: (origin) => {
    if (!origin) {
      return '*'
    }
    if (env.allowedOrigins.includes(origin)) {
      return origin
    }
    return null
  },
  credentials: true,
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Retry-After'],
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
})
