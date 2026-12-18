import { Hono } from 'hono'

import {
  CreateCategoryItemUseCase,
  DeleteExamPaperUseCase,
  DeleteSubmissionUseCase,
  DownloadSubmissionArchiveUseCase,
  GetAdminSubmissionUseCase,
  GetExamPaperFileUseCase,
  GetSubmissionFileUseCase,
  ListAdminSubmissionsUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  PurgeSubmissionFilesUseCase,
  SubmitContributionUseCase,
  UpdateAdminSubmissionUseCase,
  UpdateExamPaperUseCase
} from '../../src/application/use-cases'
import { LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository,
  DrizzleSubmissionRepository
} from '../../src/infrastructure/repositories'
import { createRequireAdminMiddleware } from '../../src/presentation/http/middlewares/require-admin'
import { createAdminExamsRoutes } from '../../src/presentation/http/routes/admin/exams.routes'
import { createAdminSubmissionsRoutes } from '../../src/presentation/http/routes/admin/submissions.routes'
import { createPublicSubmissionsRoutes } from '../../src/presentation/http/routes/public/submissions.routes'
import type { TestPostgresInstance } from './createTestDatabase'

function mountInbox(
  app: Hono,
  submissionRepo: DrizzleSubmissionRepository,
  storage: LocalFileStorageGateway
) {
  app.route(
    '/api/admin/submissions',
    createAdminSubmissionsRoutes({
      listAdminSubmissionsUseCase: new ListAdminSubmissionsUseCase(submissionRepo),
      getAdminSubmissionUseCase: new GetAdminSubmissionUseCase(submissionRepo),
      updateAdminSubmissionUseCase: new UpdateAdminSubmissionUseCase(submissionRepo),
      getSubmissionFileUseCase: new GetSubmissionFileUseCase(submissionRepo, storage),
      downloadSubmissionArchiveUseCase: new DownloadSubmissionArchiveUseCase(
        submissionRepo,
        storage
      ),
      purgeSubmissionFilesUseCase: new PurgeSubmissionFilesUseCase(submissionRepo, storage),
      deleteSubmissionUseCase: new DeleteSubmissionUseCase(submissionRepo, storage)
    })
  )
}

export function createInboxApp(pg: TestPostgresInstance, storageDir: string) {
  const storage = new LocalFileStorageGateway(storageDir)
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  const examRepo = new DrizzleExamPaperRepository(pg.db)
  const submissionRepo = new DrizzleSubmissionRepository(pg.db)

  const app = new Hono()
  app.route(
    '/api/submissions',
    createPublicSubmissionsRoutes({
      submitContributionUseCase: new SubmitContributionUseCase(submissionRepo, storage)
    })
  )

  app.use(
    '/api/admin/*',
    createRequireAdminMiddleware((headers) =>
      Promise.resolve(
        headers.get('X-Test-Admin') === '1'
          ? { user: { id: 'admin-1', email: 'admin@phddz.org', role: 'admin' } }
          : null
      )
    )
  )

  app.route(
    '/api/admin/exams',
    createAdminExamsRoutes({
      listExamPapersUseCase: new ListExamPapersUseCase(examRepo),
      publishExamPaperUseCase: new PublishExamPaperUseCase(examRepo, categoryRepo, storage),
      updateExamPaperUseCase: new UpdateExamPaperUseCase(examRepo, categoryRepo, storage),
      deleteExamPaperUseCase: new DeleteExamPaperUseCase(examRepo, storage),
      getExamPaperFileUseCase: new GetExamPaperFileUseCase(examRepo, storage)
    })
  )

  mountInbox(app, submissionRepo, storage)
  return {
    app,
    createCategory: new CreateCategoryItemUseCase(categoryRepo),
    publishExam: new PublishExamPaperUseCase(examRepo, categoryRepo, storage)
  }
}
