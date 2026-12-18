import { Hono } from 'hono'

import {
  GetCourseSheetFileUseCase,
  GetExamPaperFileUseCase,
  GetPublicCoursePackUseCase,
  GetPublicDiscoveryUseCase,
  GetPublicExamPaperUseCase,
  GetPublicMaterialHubUseCase,
  ListPublicCoursePacksUseCase,
  ListPublicExamPapersUseCase,
  ListPublicMaterialsUseCase,
  SearchPublicArchiveUseCase
} from '../../src/application/use-cases'
import { type LocalFileStorageGateway } from '../../src/infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository,
  DrizzleExamPaperRepository
} from '../../src/infrastructure/repositories'
import { createPublicCoursesRoutes } from '../../src/presentation/http/routes/public/courses.routes'
import { createPublicDiscoveryRoutes } from '../../src/presentation/http/routes/public/discovery.routes'
import { createPublicExamsRoutes } from '../../src/presentation/http/routes/public/exams.routes'
import { createPublicMaterialsRoutes } from '../../src/presentation/http/routes/public/materials.routes'
import { createPublicSearchRoutes } from '../../src/presentation/http/routes/public/search.routes'
import type { TestPostgresInstance } from './createTestDatabase'

function mountArchive(app: Hono, { categories, exams, packs, storage }: Archive) {
  app.route(
    '/api/exams',
    createPublicExamsRoutes({
      listPublicExamPapersUseCase: new ListPublicExamPapersUseCase(exams),
      getPublicExamPaperUseCase: new GetPublicExamPaperUseCase(exams),
      getExamPaperFileUseCase: new GetExamPaperFileUseCase(exams, storage)
    })
  )
  app.route(
    '/api/courses',
    createPublicCoursesRoutes({
      listPublicCoursePacksUseCase: new ListPublicCoursePacksUseCase(packs),
      getPublicCoursePackUseCase: new GetPublicCoursePackUseCase(packs),
      getCourseSheetFileUseCase: new GetCourseSheetFileUseCase(packs, storage)
    })
  )
  app.route(
    '/api/materials',
    createPublicMaterialsRoutes({
      listPublicMaterialsUseCase: new ListPublicMaterialsUseCase(categories, exams, packs),
      getPublicMaterialHubUseCase: new GetPublicMaterialHubUseCase(categories, exams, packs)
    })
  )
}

interface Archive {
  categories: DrizzleCategoryRepository
  exams: DrizzleExamPaperRepository
  packs: DrizzleCoursePackRepository
  storage: LocalFileStorageGateway
}

export function createPublicArchive(pg: TestPostgresInstance, storage: LocalFileStorageGateway) {
  const categories = new DrizzleCategoryRepository(pg.db)
  const exams = new DrizzleExamPaperRepository(pg.db)
  const packs = new DrizzleCoursePackRepository(pg.db)

  const app = new Hono()

  app.route(
    '/api/discovery',
    createPublicDiscoveryRoutes({
      getPublicDiscoveryUseCase: new GetPublicDiscoveryUseCase(categories, exams, packs)
    })
  )
  app.route(
    '/api/search',
    createPublicSearchRoutes({
      searchPublicArchiveUseCase: new SearchPublicArchiveUseCase(categories, exams, packs)
    })
  )

  mountArchive(app, { categories, exams, packs, storage })
  return { app, categories, exams, packs }
}
