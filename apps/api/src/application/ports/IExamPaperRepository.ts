import type {
  DocumentLanguage,
  ExamCoefficient,
  ExamPaperFilterInput,
  ExamPaperMaterialDto,
  PaginatedSlice,
  PublicExamFacetsDto
} from 'contracts'

export interface StoredExamPaperRecord {
  id: string
  universityId: string
  universityName: string
  specialtyId: string
  specialtyName: string
  year: number
  coeff: ExamCoefficient
  language: DocumentLanguage
  materials: ExamPaperMaterialDto[]
  storageKey: string
  fileSizeBytes: number
  createdAt: Date
  updatedAt: Date
}

export interface CreateExamPaperRecordInput {
  id: string
  universityId: string
  specialtyId: string
  year: number
  coeff: ExamCoefficient
  language: DocumentLanguage
  materialIds: string[]
  storageKey: string
  fileSizeBytes: number
  now: Date
}

export interface UpdateExamPaperRecordInput {
  id: string
  universityId: string
  specialtyId: string
  year: number
  coeff: ExamCoefficient
  language: DocumentLanguage
  materialIds: string[]
  storageKey: string
  fileSizeBytes: number
  now: Date
}

export interface ExamAdminSummary {
  totalCount: number
  availableYears: number[]
}

export interface IExamPaperRepository {
  list(filters: ExamPaperFilterInput): Promise<StoredExamPaperRecord[]>
  listPage?(filters: ExamPaperFilterInput): Promise<PaginatedSlice<StoredExamPaperRecord>>
  getAdminSummary?(): Promise<ExamAdminSummary>
  getPublicFacets?(): Promise<PublicExamFacetsDto>
  findById(id: string): Promise<StoredExamPaperRecord | null>
  create(input: CreateExamPaperRecordInput): Promise<StoredExamPaperRecord>
  update(input: UpdateExamPaperRecordInput): Promise<StoredExamPaperRecord | null>
  delete(id: string): Promise<boolean>
}
