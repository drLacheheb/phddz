import process from 'node:process'

import { serve, type ServerType } from '@hono/node-server'
import { Hono } from 'hono'

import { auth } from './auth'
import {
  addCourseSheetsUseCase,
  cacheStore,
  completeInitialSetupUseCase,
  createCategoryItemUseCase,
  createCoursePackUseCase,
  deleteCategoryItemUseCase,
  deleteCoursePackUseCase,
  deleteCourseSheetUseCase,
  deleteExamPaperUseCase,
  deleteSubmissionUseCase,
  downloadSubmissionArchiveUseCase,
  getAdminSubmissionUseCase,
  getCoursePackUseCase,
  getCourseSheetFileUseCase,
  getExamPaperFileUseCase,
  getPublicCoursePackUseCase,
  getPublicDiscoveryUseCase,
  getPublicExamPaperUseCase,
  getPublicMaterialHubUseCase,
  getSetupStatusUseCase,
  getSubmissionFileUseCase,
  listAdminSubmissionsUseCase,
  listCategoriesUseCase,
  listCoursePacksUseCase,
  listExamPapersUseCase,
  listPublicCoursePacksUseCase,
  listPublicExamPapersUseCase,
  listPublicMaterialsUseCase,
  publishExamPaperUseCase,
  purgeSubmissionFilesUseCase,
  renameCategoryItemUseCase,
  reorderCourseSheetsUseCase,
  searchPublicArchiveUseCase,
  submitContributionUseCase,
  updateAdminSubmissionUseCase,
  updateCoursePackUseCase,
  updateCourseSheetUseCase,
  updateExamPaperUseCase
} from './container'
import { env } from './infrastructure/config/env'
import { closeDatabase, runDatabaseMigrations } from './infrastructure/db'
import {
  createCatalogCacheMiddleware,
  createCatalogInvalidationMiddleware,
  createNoStoreMiddleware
} from './presentation/http/middlewares/catalog-cache'
import { corsMiddleware } from './presentation/http/middlewares/cors'
import { createRequireAdminMiddleware } from './presentation/http/middlewares/require-admin'
import {
  PUBLIC_CATALOG_CACHE_CONTROL,
  PUBLIC_SEARCH_CACHE_CONTROL
} from './presentation/http/responses/cacheHeaders'
import { createAdminCategoriesRoutes } from './presentation/http/routes/admin/categories.routes'
import { createAdminCoursesRoutes } from './presentation/http/routes/admin/courses.routes'
import { createAdminExamsRoutes } from './presentation/http/routes/admin/exams.routes'
import { createAdminSubmissionsRoutes } from './presentation/http/routes/admin/submissions.routes'
import { healthRoutes } from './presentation/http/routes/health.routes'
import { createPublicCoursesRoutes } from './presentation/http/routes/public/courses.routes'
import { createPublicDiscoveryRoutes } from './presentation/http/routes/public/discovery.routes'
import { createPublicExamsRoutes } from './presentation/http/routes/public/exams.routes'
import { createPublicMaterialsRoutes } from './presentation/http/routes/public/materials.routes'
import { createPublicSearchRoutes } from './presentation/http/routes/public/search.routes'
import { createPublicSubmissionsRoutes } from './presentation/http/routes/public/submissions.routes'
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
const adminCoursesRoutes = createAdminCoursesRoutes({
  listCoursePacksUseCase,
  getCoursePackUseCase,
  createCoursePackUseCase,
  updateCoursePackUseCase,
  deleteCoursePackUseCase,
  addCourseSheetsUseCase,
  updateCourseSheetUseCase,
  reorderCourseSheetsUseCase,
  deleteCourseSheetUseCase,
  getCourseSheetFileUseCase
})
const adminSubmissionsRoutes = createAdminSubmissionsRoutes({
  listAdminSubmissionsUseCase,
  getAdminSubmissionUseCase,
  updateAdminSubmissionUseCase,
  getSubmissionFileUseCase,
  downloadSubmissionArchiveUseCase,
  purgeSubmissionFilesUseCase,
  deleteSubmissionUseCase
})
const publicExamsRoutes = createPublicExamsRoutes({
  listPublicExamPapersUseCase,
  getPublicExamPaperUseCase,
  getExamPaperFileUseCase
})
const publicCoursesRoutes = createPublicCoursesRoutes({
  listPublicCoursePacksUseCase,
  getPublicCoursePackUseCase,
  getCourseSheetFileUseCase
})
const publicMaterialsRoutes = createPublicMaterialsRoutes({
  listPublicMaterialsUseCase,
  getPublicMaterialHubUseCase
})
const publicDiscoveryRoutes = createPublicDiscoveryRoutes({ getPublicDiscoveryUseCase })
const publicSearchRoutes = createPublicSearchRoutes({ searchPublicArchiveUseCase })
const publicSubmissionsRoutes = createPublicSubmissionsRoutes({
  submitContributionUseCase,
  rateLimit: {
    maxRequests: env.submissionRateLimitMax,
    windowMs: env.submissionRateLimitWindowMs,
    cacheStore
  }
})
const catalogCache = createCatalogCacheMiddleware({
  cacheStore,
  ttlSeconds: env.catalogCacheTtlSeconds,
  cacheControl: PUBLIC_CATALOG_CACHE_CONTROL
})
const searchCache = createCatalogCacheMiddleware({
  cacheStore,
  ttlSeconds: Math.min(env.catalogCacheTtlSeconds, 120),
  cacheControl: PUBLIC_SEARCH_CACHE_CONTROL
})
const invalidateCatalog = createCatalogInvalidationMiddleware(cacheStore)
const adminNoStore = createNoStoreMiddleware()

app.use('*', corsMiddleware)
app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw))
app.route('/api/health', healthRoutes)
app.route('/api/setup', setupRoutes)
app.use('/api/exams/*', catalogCache)
app.use('/api/courses/*', catalogCache)
app.use('/api/materials/*', catalogCache)
app.use('/api/discovery/*', catalogCache)
app.use('/api/search/*', searchCache)
app.route('/api/exams', publicExamsRoutes)
app.route('/api/courses', publicCoursesRoutes)
app.route('/api/materials', publicMaterialsRoutes)
app.route('/api/discovery', publicDiscoveryRoutes)
app.route('/api/search', publicSearchRoutes)
app.route('/api/submissions', publicSubmissionsRoutes)

app.use('/api/admin/*', adminNoStore)
app.use('/api/admin/*', requireAdmin)
app.use('/api/admin/categories/*', invalidateCatalog)
app.use('/api/admin/exams/*', invalidateCatalog)
app.use('/api/admin/courses/*', invalidateCatalog)
app.route('/api/admin/categories', adminCategoriesRoutes)
app.route('/api/admin/exams', adminExamsRoutes)
app.route('/api/admin/courses', adminCoursesRoutes)
app.route('/api/admin/submissions', adminSubmissionsRoutes)

function registerGracefulShutdown(server: ServerType): void {
  let shuttingDown = false
  const shutdown = (signal: NodeJS.Signals): void => {
    if (shuttingDown) {
      return
    }
    shuttingDown = true
    console.info(`Received ${signal}, shutting down PhDDZ API server...`)
    server.close(() => {
      void Promise.allSettled([closeDatabase(), cacheStore.close()]).finally(() => {
        process.exit(0)
      })
    })
  }
  process.once('SIGTERM', () => {
    shutdown('SIGTERM')
  })
  process.once('SIGINT', () => {
    shutdown('SIGINT')
  })
}

async function startServer(): Promise<void> {
  if (env.autoMigrate) {
    await runDatabaseMigrations()
  }
  console.info(`PhDDZ API server running on http://localhost:${String(env.port)}`)
  const server = serve({
    fetch: app.fetch,
    port: env.port
  })
  registerGracefulShutdown(server)
}

if (!('env' in import.meta)) {
  startServer().catch((error: unknown) => {
    console.error('Failed to start PhDDZ API server:', error)
    process.exit(1)
  })
}

export type AppType = typeof app
export default app
