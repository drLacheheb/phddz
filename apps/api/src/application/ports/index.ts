export type { CreateInitialAdminRecordInput, IAdminSetupRepository } from './IAdminSetupRepository'
export type { CacheIncrementResult, ICacheStore } from './ICacheStore'
export type {
  CreateCategoryRecordInput,
  ICategoryRepository,
  RenameCategoryRecordInput
} from './ICategoryRepository'
export type {
  CreateCoursePackRecordInput,
  CreateCourseSheetRecordInput,
  ICoursePackRepository,
  ReorderCourseSheetsRecordInput,
  StoredCoursePackDetailRecord,
  StoredCoursePackRecord,
  StoredCourseSheetRecord,
  UpdateCoursePackRecordInput,
  UpdateCourseSheetRecordInput
} from './ICoursePackRepository'
export type {
  CreateExamPaperRecordInput,
  IExamPaperRepository,
  StoredExamPaperRecord,
  UpdateExamPaperRecordInput
} from './IExamPaperRepository'
export type {
  FileByteRange,
  IFileStorageGateway,
  SaveFileInput,
  StoredFileMetadata,
  StoredFileStat,
  StoredFileStream
} from './IFileStorageGateway'
export type { IPasswordHasher } from './IPasswordHasher'
export type {
  CreateSubmissionFileRecordInput,
  CreateSubmissionRecordInput,
  ISubmissionRepository,
  PurgeSubmissionFilesInput,
  StoredSubmissionFileRecord,
  StoredSubmissionRecord,
  UpdateSubmissionTriageInput
} from './ISubmissionRepository'
