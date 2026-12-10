import {
  CompleteInitialSetupUseCase,
  CreateCategoryItemUseCase,
  DeleteCategoryItemUseCase,
  DeleteExamPaperUseCase,
  GetExamPaperFileUseCase,
  GetPublicExamPaperUseCase,
  GetSetupStatusUseCase,
  ListCategoriesUseCase,
  ListExamPapersUseCase,
  ListPublicExamPapersUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase,
  UpdateExamPaperUseCase
} from './application/use-cases'
import { getDatabase } from './infrastructure/db'
import { BetterAuthPasswordHasher, createFileStorageGateway } from './infrastructure/gateways'
import {
  DrizzleAdminSetupRepository,
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository
} from './infrastructure/repositories'

// 1. Instantiate Infrastructure Repositories & Gateways
const database = getDatabase()
export const fileStorageGateway = createFileStorageGateway()
export const passwordHasher = new BetterAuthPasswordHasher()
export const adminSetupRepository = new DrizzleAdminSetupRepository(database)
export const categoryRepository = new DrizzleCategoryRepository(database)
export const examPaperRepository = new DrizzleExamPaperRepository(database)

// 2. Instantiate Application Use Cases with Injected Dependencies
export const getSetupStatusUseCase = new GetSetupStatusUseCase(adminSetupRepository)
export const completeInitialSetupUseCase = new CompleteInitialSetupUseCase(
  adminSetupRepository,
  passwordHasher
)
export const listCategoriesUseCase = new ListCategoriesUseCase(categoryRepository)
export const createCategoryItemUseCase = new CreateCategoryItemUseCase(categoryRepository)
export const renameCategoryItemUseCase = new RenameCategoryItemUseCase(categoryRepository)
export const deleteCategoryItemUseCase = new DeleteCategoryItemUseCase(categoryRepository)

export const listExamPapersUseCase = new ListExamPapersUseCase(examPaperRepository)
export const listPublicExamPapersUseCase = new ListPublicExamPapersUseCase(examPaperRepository)
export const getPublicExamPaperUseCase = new GetPublicExamPaperUseCase(examPaperRepository)
export const publishExamPaperUseCase = new PublishExamPaperUseCase(
  examPaperRepository,
  categoryRepository,
  fileStorageGateway
)
export const updateExamPaperUseCase = new UpdateExamPaperUseCase(
  examPaperRepository,
  categoryRepository,
  fileStorageGateway
)
export const deleteExamPaperUseCase = new DeleteExamPaperUseCase(
  examPaperRepository,
  fileStorageGateway
)
export const getExamPaperFileUseCase = new GetExamPaperFileUseCase(
  examPaperRepository,
  fileStorageGateway
)
