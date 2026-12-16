import {
  AddCourseSheetsUseCase,
  CompleteInitialSetupUseCase,
  CreateCategoryItemUseCase,
  CreateCoursePackUseCase,
  DeleteCategoryItemUseCase,
  DeleteCoursePackUseCase,
  DeleteCourseSheetUseCase,
  DeleteExamPaperUseCase,
  DeleteSubmissionUseCase,
  DownloadSubmissionArchiveUseCase,
  GetAdminSubmissionUseCase,
  GetCoursePackUseCase,
  GetCourseSheetFileUseCase,
  GetExamPaperFileUseCase,
  GetPublicCoursePackUseCase,
  GetPublicDiscoveryUseCase,
  GetPublicExamPaperUseCase,
  GetPublicMaterialHubUseCase,
  GetSetupStatusUseCase,
  GetSubmissionFileUseCase,
  ListAdminSubmissionsUseCase,
  ListCategoriesUseCase,
  ListCoursePacksUseCase,
  ListExamPapersUseCase,
  ListPublicCoursePacksUseCase,
  ListPublicExamPapersUseCase,
  ListPublicMaterialsUseCase,
  PublishExamPaperUseCase,
  PurgeSubmissionFilesUseCase,
  RenameCategoryItemUseCase,
  ReorderCourseSheetsUseCase,
  SearchPublicArchiveUseCase,
  SubmitContributionUseCase,
  UpdateAdminSubmissionUseCase,
  UpdateCoursePackUseCase,
  UpdateCourseSheetUseCase,
  UpdateExamPaperUseCase
} from './application/use-cases'
import { getDatabase } from './infrastructure/db'
import {
  BetterAuthPasswordHasher,
  createCacheStore,
  createFileStorageGateway
} from './infrastructure/gateways'
import {
  DrizzleAdminSetupRepository,
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository,
  DrizzleExamPaperRepository,
  DrizzleSubmissionRepository
} from './infrastructure/repositories'

// 1. Instantiate Infrastructure Repositories & Gateways
const database = getDatabase()
export const cacheStore = createCacheStore()
export const fileStorageGateway = createFileStorageGateway()
export const passwordHasher = new BetterAuthPasswordHasher()
export const adminSetupRepository = new DrizzleAdminSetupRepository(database)
export const categoryRepository = new DrizzleCategoryRepository(database)
export const examPaperRepository = new DrizzleExamPaperRepository(database)
export const coursePackRepository = new DrizzleCoursePackRepository(database)
export const submissionRepository = new DrizzleSubmissionRepository(database)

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

export const listCoursePacksUseCase = new ListCoursePacksUseCase(coursePackRepository)
export const listPublicCoursePacksUseCase = new ListPublicCoursePacksUseCase(coursePackRepository)
export const getCoursePackUseCase = new GetCoursePackUseCase(coursePackRepository)
export const getPublicCoursePackUseCase = new GetPublicCoursePackUseCase(coursePackRepository)
export const createCoursePackUseCase = new CreateCoursePackUseCase(
  coursePackRepository,
  categoryRepository
)
export const updateCoursePackUseCase = new UpdateCoursePackUseCase(
  coursePackRepository,
  categoryRepository
)
export const deleteCoursePackUseCase = new DeleteCoursePackUseCase(
  coursePackRepository,
  fileStorageGateway
)
export const addCourseSheetsUseCase = new AddCourseSheetsUseCase(
  coursePackRepository,
  fileStorageGateway
)
export const updateCourseSheetUseCase = new UpdateCourseSheetUseCase(
  coursePackRepository,
  fileStorageGateway
)
export const reorderCourseSheetsUseCase = new ReorderCourseSheetsUseCase(coursePackRepository)
export const deleteCourseSheetUseCase = new DeleteCourseSheetUseCase(
  coursePackRepository,
  fileStorageGateway
)
export const getCourseSheetFileUseCase = new GetCourseSheetFileUseCase(
  coursePackRepository,
  fileStorageGateway
)

export const listPublicMaterialsUseCase = new ListPublicMaterialsUseCase(
  categoryRepository,
  examPaperRepository,
  coursePackRepository
)
export const getPublicMaterialHubUseCase = new GetPublicMaterialHubUseCase(
  categoryRepository,
  examPaperRepository,
  coursePackRepository
)
export const getPublicDiscoveryUseCase = new GetPublicDiscoveryUseCase(
  categoryRepository,
  examPaperRepository,
  coursePackRepository
)
export const searchPublicArchiveUseCase = new SearchPublicArchiveUseCase(
  categoryRepository,
  examPaperRepository,
  coursePackRepository
)
export const submitContributionUseCase = new SubmitContributionUseCase(
  submissionRepository,
  fileStorageGateway
)
export const listAdminSubmissionsUseCase = new ListAdminSubmissionsUseCase(submissionRepository)
export const getAdminSubmissionUseCase = new GetAdminSubmissionUseCase(submissionRepository)
export const updateAdminSubmissionUseCase = new UpdateAdminSubmissionUseCase(submissionRepository)
export const getSubmissionFileUseCase = new GetSubmissionFileUseCase(
  submissionRepository,
  fileStorageGateway
)
export const downloadSubmissionArchiveUseCase = new DownloadSubmissionArchiveUseCase(
  submissionRepository,
  fileStorageGateway
)
export const purgeSubmissionFilesUseCase = new PurgeSubmissionFilesUseCase(
  submissionRepository,
  fileStorageGateway
)
export const deleteSubmissionUseCase = new DeleteSubmissionUseCase(
  submissionRepository,
  fileStorageGateway
)
