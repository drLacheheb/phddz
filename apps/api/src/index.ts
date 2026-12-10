import { serve } from '@hono/node-server'
import { Hono } from 'hono'

import { auth } from './auth'
import {
  completeInitialSetupUseCase,
  createCategoryItemUseCase,
  deleteCategoryItemUseCase,
  deleteExamPaperUseCase,
  getExamPaperFileUseCase,
  getPublicExamPaperUseCase,
  getSetupStatusUseCase,
  listCategoriesUseCase,
  listExamPapersUseCase,
  listPublicExamPapersUseCase,
  publishExamPaperUseCase,
  renameCategoryItemUseCase,
  updateExamPaperUseCase
} from './container'
import { env } from './infrastructure/config/env'
import { corsMiddleware } from './presentation/http/middlewares/cors'
import { createRequireAdminMiddleware } from './presentation/http/middlewares/require-admin'
import { createAdminCategoriesRoutes } from './presentation/http/routes/admin/categories.routes'
import { createAdminExamsRoutes } from './presentation/http/routes/admin/exams.routes'
import { healthRoutes } from './presentation/http/routes/health.routes'
import { createPublicExamsRoutes } from './presentation/http/routes/public/exams.routes'
import { createSetupRoutes } from './presentation/http/routes/setup.routes'

const app = new Hono()
const requireAdmin = createRequireAdminMiddleware((headers) => auth.api.getSession({ headers }))
const setupRoutes = createSetupRoutes({
  getSetupStatusUseCase,
  completeInitialSetupUseCase
})
const adminCategoriesRoutes = createAdminCategoriesRoutes({
  listCategoriesUseCase,
  createCategoryItemUseCase,
  renameCategoryItemUseCase,
  deleteCategoryItemUseCase
})
const adminExamsRoutes = createAdminExamsRoutes({
  listExamPapersUseCase,
  publishExamPaperUseCase,
  updateExamPaperUseCase,
  deleteExamPaperUseCase,
  getExamPaperFileUseCase
})

const publicExamsRoutes = createPublicExamsRoutes({
  listPublicExamPapersUseCase,
  getPublicExamPaperUseCase,
  getExamPaperFileUseCase
})

app.use('*', corsMiddleware)
app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw))
app.route('/api/health', healthRoutes)
app.route('/api/setup', setupRoutes)
app.route('/api/exams', publicExamsRoutes)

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
