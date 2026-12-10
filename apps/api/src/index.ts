import { serve } from '@hono/node-server'
import { Hono } from 'hono'

import { auth } from './auth'
import { env } from './infrastructure/config/env'
import { corsMiddleware } from './presentation/http/middlewares/cors'
import { createRequireAdminMiddleware } from './presentation/http/middlewares/require-admin'
import { adminCategoriesRoutes } from './presentation/http/routes/admin/categories.routes'
import { adminExamsRoutes } from './presentation/http/routes/admin/exams.routes'
import { healthRoutes } from './presentation/http/routes/health.routes'
import { setupRoutes } from './presentation/http/routes/setup.routes'

const app = new Hono()
const requireAdmin = createRequireAdminMiddleware((headers) => auth.api.getSession({ headers }))

app.use('*', corsMiddleware)
app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw))
app.route('/api/health', healthRoutes)
app.route('/api/setup', setupRoutes)

app.use('/api/admin/*', requireAdmin)
app.route('/api/admin/categories', adminCategoriesRoutes)
app.route('/api/admin/exams', adminExamsRoutes)

if (!('env' in import.meta)) {
  console.info(`PhDDZ API server running on http://localhost:${String(env.port)}`)
  serve({
    fetch: app.fetch,
    port: env.port
  })
}

export type AppType = typeof app
export default app
