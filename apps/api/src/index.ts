import { serve } from '@hono/node-server'
import { Hono } from 'hono'

import { auth } from './auth'
import { env } from './infrastructure/config/env'
import { corsMiddleware } from './presentation/http/middlewares/cors'
import { healthRoutes } from './presentation/http/routes/health.routes'

const app = new Hono()

app.use('*', corsMiddleware)
app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw))
app.route('/api/health', healthRoutes)

if (!('env' in import.meta)) {
  console.info(`PhDDZ API server running on http://localhost:${String(env.port)}`)
  serve({
    fetch: app.fetch,
    port: env.port
  })
}

export type AppType = typeof app
export default app
