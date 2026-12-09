import {
  CreateCategoryItemUseCase,
  DeleteCategoryItemUseCase,
  DeleteExamPaperUseCase,
  GetExamPaperFileUseCase,
  ListCategoriesUseCase,
  ListExamPapersUseCase,
  PublishExamPaperUseCase,
  RenameCategoryItemUseCase,
  UpdateExamPaperUseCase
} from './application/use-cases'
import { LocalFileStorageGateway } from './infrastructure/gateways'
import {
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository
} from './infrastructure/repositories'

// 1. Instantiate Infrastructure Repositories & Gateways
export const fileStorageGateway = new LocalFileStorageGateway()
export const categoryRepository = new DrizzleCategoryRepository()
export const examPaperRepository = new DrizzleExamPaperRepository()

// 2. Instantiate Application Use Cases with Injected Dependencies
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
