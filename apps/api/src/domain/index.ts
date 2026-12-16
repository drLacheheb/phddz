export {
  cleanCategoryAlias,
  cleanCategoryName,
  normalizeCategoryAliases,
  normalizeCategoryKey
} from './categories/normalizeCategoryName'
export { assertValidAcademicYear } from './courses/academicYearValidation'
export {
  buildCourseSheetDownloadFilename,
  type CourseSheetFilenameParts
} from './courses/buildCourseSheetDownloadFilename'
export {
  deriveDefaultSheetTitle,
  normalizeCourseSheetTitle
} from './courses/courseSheetTitleValidation'
export { DomainError, type DomainErrorCode } from './errors/DomainError'
export {
  buildExamDownloadFilename,
  type ExamFilenameParts
} from './exams/buildExamDownloadFilename'
export { assertValidExamYear } from './exams/examYearValidation'
export {
  assertValidPdfUpload,
  MAX_PDF_SIZE_BYTES,
  type PdfUploadPayload
} from './exams/pdfValidation'
export {
  normalizeSearchText,
  rankSearchMatches,
  type SearchMatchCandidate,
  tokenizeSearchQuery
} from './search/searchMatching'
export { generatePublicShortId } from './shared/generatePublicShortId'
export { buildZipArchive, computeCrc32, type ZipArchiveEntry } from './submissions/buildZipArchive'
export {
  assertValidSubmissionStatus,
  buildSafeDownloadFilename,
  buildSubmissionArchiveFilename,
  matchesSubmissionSearchQuery,
  normalizeAdminNote,
  type SubmissionSearchCandidate
} from './submissions/submissionTriageValidation'
export {
  assertSubmissionMatchesMode,
  assertValidSubmissionMode,
  normalizeContributorName,
  normalizeSubmissionNote,
  sanitizeSubmissionFilename,
  type SubmissionFilePayload,
  type ValidatedSubmissionFile,
  validateSubmissionFile,
  validateSubmissionFiles
} from './submissions/submissionValidation'
