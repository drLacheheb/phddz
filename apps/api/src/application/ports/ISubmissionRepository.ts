import type { SubmissionStatus } from 'contracts'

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

export interface ISubmissionRepository {
  create(input: CreateSubmissionRecordInput): Promise<StoredSubmissionRecord>
  findById(id: string): Promise<StoredSubmissionRecord | null>
}
