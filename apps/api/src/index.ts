import { serve } from '@hono/node-server'
import { Hono } from 'hono'

import { auth } from './auth'
import {
  addCourseSheetsUseCase,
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
import { corsMiddleware } from './presentation/http/middlewares/cors'
import { createRequireAdminMiddleware } from './presentation/http/middlewares/require-admin'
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
    windowMs: env.submissionRateLimitWindowMs
  }
})

app.use('*', corsMiddleware)
app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw))
app.route('/api/health', healthRoutes)
app.route('/api/setup', setupRoutes)
app.route('/api/exams', publicExamsRoutes)
app.route('/api/courses', publicCoursesRoutes)
app.route('/api/materials', publicMaterialsRoutes)
app.route('/api/discovery', publicDiscoveryRoutes)
app.route('/api/search', publicSearchRoutes)
app.route('/api/submissions', publicSubmissionsRoutes)

app.use('/api/admin/*', requireAdmin)
app.route('/api/admin/categories', adminCategoriesRoutes)
app.route('/api/admin/exams', adminExamsRoutes)
app.route('/api/admin/courses', adminCoursesRoutes)
app.route('/api/admin/submissions', adminSubmissionsRoutes)

if (!('env' in import.meta)) {
  console.info(`PhDDZ API server running on http://localhost:${String(env.port)}`)
  serve({
    fetch: app.fetch,
    port: env.port
  })
}

export type AppType = typeof app
export default app
