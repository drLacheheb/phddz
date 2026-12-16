import { randomUUID } from 'node:crypto'

import type { PublicSubmissionReceiptDto, SubmissionMode } from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import {
  assertSubmissionMatchesMode,
  assertValidSubmissionMode,
  normalizeContributorName,
  normalizeSubmissionNote,
  type SubmissionFilePayload,
  type ValidatedSubmissionFile,
  validateSubmissionFiles
} from '../../../domain/submissions/submissionValidation'
import type { IFileStorageGateway } from '../../ports/IFileStorageGateway'
import type {
  CreateSubmissionFileRecordInput,
  ISubmissionRepository,
  StoredSubmissionRecord
} from '../../ports/ISubmissionRepository'

export interface SubmitContributionCommand {
  mode: SubmissionMode
  contributorName?: string | null | undefined
  note?: string | null | undefined
  files: readonly SubmissionFilePayload[]
}

function toPublicSubmissionReceipt(record: StoredSubmissionRecord): PublicSubmissionReceiptDto {
  return {
    id: record.id,
    contributorName: record.contributorName,
    note: record.note,
    status: record.status,
    fileCount: record.files.length,
    files: record.files.map((file) => ({
      id: file.id,
      originalFilename: file.originalFilename,
      mimeType: file.mimeType,
      fileSizeBytes: file.fileSizeBytes
    })),
    createdAt: record.createdAt.toISOString()
  }
}

export class SubmitContributionUseCase {
  private readonly submissionRepository: ISubmissionRepository
  private readonly fileStorageGateway: IFileStorageGateway

  constructor(
    submissionRepository: ISubmissionRepository,
    fileStorageGateway: IFileStorageGateway
  ) {
    this.submissionRepository = submissionRepository
    this.fileStorageGateway = fileStorageGateway
  }

  private async rollbackInboxFiles(storageKeys: readonly string[]): Promise<void> {
    await Promise.all(
      storageKeys.map((storageKey) =>
        this.fileStorageGateway.delete('inbox', storageKey).catch(() => false)
      )
    )
  }

  private async storeInboxFiles(
    validatedFiles: readonly ValidatedSubmissionFile[]
  ): Promise<CreateSubmissionFileRecordInput[]> {
    const storedInputs: CreateSubmissionFileRecordInput[] = []
    try {
      for (const file of validatedFiles) {
        const fileId = randomUUID()
        const storageKey = `submission_${fileId}${file.extension}`
        const stored = await this.fileStorageGateway.save({
          bucket: 'inbox',
          storageKey,
          content: file.bytes,
          contentType: file.mimeType
        })
        storedInputs.push({
          id: fileId,
          originalFilename: file.originalFilename,
          mimeType: file.mimeType,
          storageKey: stored.storageKey,
          fileSizeBytes: stored.sizeBytes
        })
      }
      return storedInputs
    } catch (error: unknown) {
      await this.rollbackInboxFiles(storedInputs.map((item) => item.storageKey))
      throw error
    }
  }

  async execute(command: SubmitContributionCommand): Promise<PublicSubmissionReceiptDto> {
    assertValidSubmissionMode(command.mode)
    if (command.mode === 'note' && command.files.length > 0) {
      throw new DomainError('VALIDATION', 'Files are not allowed in text-only mode')
    }

    const contributorName = normalizeContributorName(command.contributorName)
    const note = normalizeSubmissionNote(command.note)
    const validatedFiles = validateSubmissionFiles(command.files)
    assertSubmissionMatchesMode(command.mode, note, validatedFiles)

    const storedFiles = await this.storeInboxFiles(validatedFiles)
    try {
      const created = await this.submissionRepository.create({
        id: randomUUID(),
        contributorName,
        note,
        files: storedFiles,
        now: new Date()
      })
      return toPublicSubmissionReceipt(created)
    } catch (error: unknown) {
      await this.rollbackInboxFiles(storedFiles.map((item) => item.storageKey))
      throw error
    }
  }
}
