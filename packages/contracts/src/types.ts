export const DOCUMENT_LANGUAGES = ['FR', 'EN'] as const
export type DocumentLanguage = (typeof DOCUMENT_LANGUAGES)[number]

export const EXAM_COEFFICIENTS = [1, 3] as const
export type ExamCoefficient = (typeof EXAM_COEFFICIENTS)[number]

export const SEMESTER_CODES = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9', 'S10'] as const
export type SemesterCode = (typeof SEMESTER_CODES)[number]

export const COURSE_SHEET_CATEGORIES = ['cours', 'td', 'tp'] as const
export type CourseSheetCategory = (typeof COURSE_SHEET_CATEGORIES)[number]

export const COURSE_TRACKS = ['LMD', 'Ing'] as const
export type CourseTrack = (typeof COURSE_TRACKS)[number]

export const SUBMISSION_STATUSES = ['new', 'reviewed', 'done', 'archived'] as const
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number]

export type StorageBucket = 'published' | 'inbox'

export interface HealthResponse {
  status: 'healthy'
  service: 'phddz-api'
  timestamp: string
}
