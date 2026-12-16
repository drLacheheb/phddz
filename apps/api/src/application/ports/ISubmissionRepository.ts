import type {
  AdminSubmissionsListQueryInput,
  AdminSubmissionStatusCountsDto,
  PaginatedSlice,
  SubmissionStatus
} from 'contracts'

export interface CreateSubmissionFileRecordInput {
  id: string
  originalFilename: string
  mimeType: string
  storageKey: string
  fileSizeBytes: number
}

export interface CreateSubmissionRecordInput {
  id: string
  contributorName: string
  note: string | null
  files: CreateSubmissionFileRecordInput[]
  now: Date
}

export interface UpdateSubmissionTriageInput {
  id: string
  status?: SubmissionStatus | undefined
  adminNote?: string | null | undefined
  now: Date
}

export interface PurgeSubmissionFilesInput {
  id: string
  now: Date
}

export interface StoredSubmissionFileRecord {
  id: string
  submissionId: string
  originalFilename: string
  mimeType: string
  storageKey: string
  fileSizeBytes: number
  createdAt: Date
}

export interface StoredSubmissionRecord {
  id: string
  contributorName: string
  note: string | null
  status: SubmissionStatus
  adminNote: string | null
  filesPurgedAt: Date | null
  files: StoredSubmissionFileRecord[]
  createdAt: Date
  updatedAt: Date
}

export interface SubmissionPageResult extends PaginatedSlice<StoredSubmissionRecord> {
  counts: AdminSubmissionStatusCountsDto
}

export interface ISubmissionRepository {
  list(): Promise<StoredSubmissionRecord[]>
  listPage?(filters: AdminSubmissionsListQueryInput): Promise<SubmissionPageResult>
  create(input: CreateSubmissionRecordInput): Promise<StoredSubmissionRecord>
  findById(id: string): Promise<StoredSubmissionRecord | null>
  updateTriage(input: UpdateSubmissionTriageInput): Promise<StoredSubmissionRecord | null>
  purgeFiles(input: PurgeSubmissionFilesInput): Promise<StoredSubmissionRecord | null>
  delete(id: string): Promise<boolean>
}
