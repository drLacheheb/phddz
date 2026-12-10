import {
  CompleteInitialSetupUseCase,
  CreateCategoryItemUseCase,
  DeleteCategoryItemUseCase,
  DeleteExamPaperUseCase,
  GetExamPaperFileUseCase,
  GetSetupStatusUseCase,
  ListCategoriesUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase,
  UpdateExamPaperUseCase
} from './application/use-cases'
import { BetterAuthPasswordHasher, LocalFileStorageGateway } from './infrastructure/gateways'
import {
  DrizzleAdminSetupRepository,
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository
} from './infrastructure/repositories'

// 1. Instantiate Infrastructure Repositories & Gateways
export const fileStorageGateway = new LocalFileStorageGateway()
export const passwordHasher = new BetterAuthPasswordHasher()
export const adminSetupRepository = new DrizzleAdminSetupRepository()
export const categoryRepository = new DrizzleCategoryRepository()
export const examPaperRepository = new DrizzleExamPaperRepository()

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
