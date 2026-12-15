import type {
  CreateSubmissionRecordInput,
  ISubmissionRepository,
  PurgeSubmissionFilesInput,
  StoredSubmissionRecord,
  UpdateSubmissionTriageInput
} from '../../src/application/ports'

export class FakeSubmissionRepository implements ISubmissionRepository {
  private readonly submissions = new Map<string, StoredSubmissionRecord>()
  private failCreateMessage: string | null = null

  failNextCreate(message = 'Simulated database failure'): void {
    this.failCreateMessage = message
  }

  list(): Promise<StoredSubmissionRecord[]> {
    const sorted = Array.from(this.submissions.values()).sort((left, right) => {
      const delta = right.createdAt.getTime() - left.createdAt.getTime()
      return delta !== 0 ? delta : right.id.localeCompare(left.id)
    })
    return Promise.resolve(sorted)
  }

  create(input: CreateSubmissionRecordInput): Promise<StoredSubmissionRecord> {
    if (this.failCreateMessage !== null) {
      const error = new Error(this.failCreateMessage)
      this.failCreateMessage = null
      return Promise.reject(error)
    }

    const record: StoredSubmissionRecord = {
      id: input.id,
      contributorName: input.contributorName,
      note: input.note,
      status: 'new',
      adminNote: null,
      filesPurgedAt: null,
      files: input.files.map((file, index) => ({
        ...file,
        submissionId: input.id,
        createdAt: new Date(input.now.getTime() + index)
      })),
      createdAt: input.now,
      updatedAt: input.now
    }

    this.submissions.set(record.id, record)
    return Promise.resolve(record)
  }

  findById(id: string): Promise<StoredSubmissionRecord | null> {
    return Promise.resolve(this.submissions.get(id) ?? null)
  }

  updateTriage(input: UpdateSubmissionTriageInput): Promise<StoredSubmissionRecord | null> {
    const existing = this.submissions.get(input.id)
    if (!existing) {
      return Promise.resolve(null)
    }
    const updated: StoredSubmissionRecord = {
      ...existing,
      status: input.status ?? existing.status,
      adminNote: input.adminNote !== undefined ? input.adminNote : existing.adminNote,
      updatedAt: input.now
    }
    this.submissions.set(input.id, updated)
    return Promise.resolve(updated)
  }

  purgeFiles(input: PurgeSubmissionFilesInput): Promise<StoredSubmissionRecord | null> {
    const existing = this.submissions.get(input.id)
    if (!existing) {
      return Promise.resolve(null)
    }
    const updated: StoredSubmissionRecord = {
      ...existing,
      files: [],
      filesPurgedAt: input.now,
      updatedAt: input.now
    }
    this.submissions.set(input.id, updated)
    return Promise.resolve(updated)
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.submissions.delete(id))
  }

  listAll(): StoredSubmissionRecord[] {
    return Array.from(this.submissions.values())
  }
}
