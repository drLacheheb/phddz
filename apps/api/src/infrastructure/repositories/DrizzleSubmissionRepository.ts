import { SUBMISSION_STATUSES, type SubmissionStatus } from 'contracts'
import { asc, eq } from 'drizzle-orm'

import type {
  CreateSubmissionRecordInput,
  ISubmissionRepository,
  StoredSubmissionFileRecord,
  StoredSubmissionRecord
} from '../../application/ports/ISubmissionRepository'
import type { AppDatabase } from '../db'
import { submissionFiles, submissions } from '../db/schema'

function toSubmissionStatus(raw: string): SubmissionStatus {
  const matched = SUBMISSION_STATUSES.find((status) => status === raw)
  return matched ?? 'new'
}

function toStoredFileRecord(row: typeof submissionFiles.$inferSelect): StoredSubmissionFileRecord {
  return {
    id: row.id,
    submissionId: row.submissionId,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    storageKey: row.storageKey,
    fileSizeBytes: row.fileSizeBytes,
    createdAt: row.createdAt
  }
}

function toStoredSubmissionRecord(
  row: typeof submissions.$inferSelect,
  files: StoredSubmissionFileRecord[]
): StoredSubmissionRecord {
  return {
    id: row.id,
    contributorName: row.contributorName,
    note: row.note,
    status: toSubmissionStatus(row.status),
    adminNote: row.adminNote,
    filesPurgedAt: row.filesPurgedAt,
    files,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  }
}

export class DrizzleSubmissionRepository implements ISubmissionRepository {
  private readonly database: AppDatabase

  constructor(database: AppDatabase) {
    this.database = database
  }

  async findById(id: string): Promise<StoredSubmissionRecord | null> {
    const rows = await this.database
      .select()
      .from(submissions)
      .where(eq(submissions.id, id))
      .limit(1)
    const row = rows[0]
    if (!row) {
      return null
    }

    const fileRows = await this.database
      .select()
      .from(submissionFiles)
      .where(eq(submissionFiles.submissionId, id))
      .orderBy(asc(submissionFiles.createdAt), asc(submissionFiles.id))

    return toStoredSubmissionRecord(row, fileRows.map(toStoredFileRecord))
  }

  async create(input: CreateSubmissionRecordInput): Promise<StoredSubmissionRecord> {
    await this.database.transaction(async (tx) => {
      await tx.insert(submissions).values({
        id: input.id,
        contributorName: input.contributorName,
        note: input.note,
        status: 'new',
        adminNote: null,
        filesPurgedAt: null,
        createdAt: input.now,
        updatedAt: input.now
      })

      if (input.files.length > 0) {
        await tx.insert(submissionFiles).values(
          input.files.map((file, index) => ({
            id: file.id,
            submissionId: input.id,
            originalFilename: file.originalFilename,
            mimeType: file.mimeType,
            storageKey: file.storageKey,
            fileSizeBytes: file.fileSizeBytes,
            createdAt: new Date(input.now.getTime() + index)
          }))
        )
      }
    })

    const created = await this.findById(input.id)
    if (!created) {
      throw new Error(`Failed to reload created submission: ${input.id}`)
    }
    return created
  }
}
