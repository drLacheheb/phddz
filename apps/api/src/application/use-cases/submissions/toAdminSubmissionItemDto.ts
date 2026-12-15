import type { AdminSubmissionItemDto } from 'contracts'

import type { StoredSubmissionRecord } from '../../ports/ISubmissionRepository'

export function toAdminSubmissionItemDto(record: StoredSubmissionRecord): AdminSubmissionItemDto {
  const totalFileSizeBytes = record.files.reduce((sum, file) => sum + file.fileSizeBytes, 0)
  return {
    id: record.id,
    contributorName: record.contributorName,
    note: record.note,
    status: record.status,
    adminNote: record.adminNote,
    fileCount: record.files.length,
    totalFileSizeBytes,
    files: record.files.map((file) => ({
      id: file.id,
      originalFilename: file.originalFilename,
      mimeType: file.mimeType,
      fileSizeBytes: file.fileSizeBytes,
      createdAt: file.createdAt.toISOString()
    })),
    filesPurgedAt: record.filesPurgedAt ? record.filesPurgedAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString()
  }
}
