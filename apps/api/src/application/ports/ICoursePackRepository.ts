import type {
  CoursePackCountsDto,
  CoursePackFilterInput,
  CourseSheetCategory,
  CourseTrack,
  DocumentLanguage,
  PaginatedSlice,
  PublicCoursePackFacetsDto,
  SemesterCode
} from 'contracts'

export interface StoredCourseSheetRecord {
  id: string
  coursePackId: string
  category: CourseSheetCategory
  title: string
  displayOrder: number
  storageKey: string
  fileSizeBytes: number
  createdAt: Date
  updatedAt: Date
}

export interface StoredCoursePackRecord {
  id: string
  universityId: string
  universityName: string
  materialId: string
  materialName: string
  semester: SemesterCode
  academicYear: string
  language: DocumentLanguage
  track: CourseTrack | null
  counts: CoursePackCountsDto
  createdAt: Date
  updatedAt: Date
}

export interface StoredCoursePackDetailRecord extends StoredCoursePackRecord {
  sheets: StoredCourseSheetRecord[]
}

export interface CreateCoursePackRecordInput {
  id: string
  universityId: string
  materialId: string
  semester: SemesterCode
  academicYear: string
  language: DocumentLanguage
  track: CourseTrack | null
  now: Date
}

export interface UpdateCoursePackRecordInput {
  id: string
  universityId: string
  materialId: string
  semester: SemesterCode
  academicYear: string
  language: DocumentLanguage
  track: CourseTrack | null
  now: Date
}

export interface CreateCourseSheetRecordInput {
  id: string
  coursePackId: string
  category: CourseSheetCategory
  title: string
  displayOrder: number
  storageKey: string
  fileSizeBytes: number
  now: Date
}

export interface UpdateCourseSheetRecordInput {
  id: string
  coursePackId: string
  title: string
  storageKey: string
  fileSizeBytes: number
  now: Date
}

export interface ReorderCourseSheetsRecordInput {
  coursePackId: string
  category: CourseSheetCategory
  sheetIds: string[]
  now: Date
}

export interface CoursePackAdminSummary {
  totalCount: number
  availableAcademicYears: string[]
}

export interface CoursePackListOptions {
  nonEmptyOnly?: boolean | undefined
}

export interface ICoursePackRepository {
  list(
    filters: CoursePackFilterInput,
    options?: CoursePackListOptions
  ): Promise<StoredCoursePackRecord[]>
  listPage?(
    filters: CoursePackFilterInput,
    options?: CoursePackListOptions
  ): Promise<PaginatedSlice<StoredCoursePackRecord>>
  getAdminSummary?(): Promise<CoursePackAdminSummary>
  getPublicFacets?(): Promise<PublicCoursePackFacetsDto>
  findById(id: string): Promise<StoredCoursePackDetailRecord | null>
  create(input: CreateCoursePackRecordInput): Promise<StoredCoursePackDetailRecord>
  update(input: UpdateCoursePackRecordInput): Promise<StoredCoursePackDetailRecord | null>
  delete(id: string): Promise<boolean>
  addSheets(
    coursePackId: string,
    sheets: CreateCourseSheetRecordInput[]
  ): Promise<StoredCourseSheetRecord[]>
  updateSheet(input: UpdateCourseSheetRecordInput): Promise<StoredCourseSheetRecord | null>
  reorderSheets(input: ReorderCourseSheetsRecordInput): Promise<StoredCourseSheetRecord[]>
  deleteSheet(coursePackId: string, sheetId: string): Promise<boolean>
}
