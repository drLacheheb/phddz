import type {
  CreateSubmissionRecordInput,
  ISubmissionRepository,
  StoredSubmissionRecord
} from '../../src/application/ports'

export class FakeSubmissionRepository implements ISubmissionRepository {
  private readonly submissions = new Map<string, StoredSubmissionRecord>()
  private failCreateMessage: string | null = null

  failNextCreate(message = 'Simulated database failure'): void {
    this.failCreateMessage = message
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
      files: input.files.map((file) => ({
        ...file,
        submissionId: input.id,
        createdAt: input.now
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

  listAll(): StoredSubmissionRecord[] {
    return Array.from(this.submissions.values())
  }
}
