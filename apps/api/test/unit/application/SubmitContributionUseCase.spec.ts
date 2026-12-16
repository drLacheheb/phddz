import { describe, expect, it } from 'vitest'

import type { SaveFileInput, StoredFileMetadata } from '../../../src/application/ports'
import { SubmitContributionUseCase } from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'
import { FakeSubmissionRepository } from '../../mocks/FakeSubmissionRepository'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const SAMPLE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])

class FailOnSecondSaveStorageGateway extends FakeFileStorageGateway {
  private saveCount = 0

  override save(input: SaveFileInput): Promise<StoredFileMetadata> {
    this.saveCount += 1
    if (this.saveCount === 2) {
      return Promise.reject(new Error('Disk full'))
    }
    return super.save(input)
  }
}

describe('SubmitContributionUseCase', () => {
  it('saves raw file-only contributions exclusively into the private inbox bucket', async () => {
    const repo = new FakeSubmissionRepository()
    const storage = new FakeFileStorageGateway()
    const useCase = new SubmitContributionUseCase(repo, storage)

    const receipt = await useCase.execute({
      mode: 'files',
      files: [
        { fileName: 'usthb_2025.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF },
        { fileName: 'page2.png', mimeType: 'image/png', bytes: SAMPLE_PNG }
      ]
    })

    expect(receipt.status).toBe('new')
    expect(receipt.contributorName).toBe('Anonymous')
    expect(receipt.note).toBeNull()
    expect(receipt.fileCount).toBe(2)
    expect(receipt.files.map((file) => file.originalFilename)).toEqual([
      'usthb_2025.pdf',
      'page2.png'
    ])
    const storedKeys = storage.listKeys('inbox')
    expect(storedKeys.map((key) => storage.getContentType('inbox', key))).toEqual([
      'application/pdf',
      'image/png'
    ])
    expect('storageKey' in (receipt.files[0] as object)).toBe(false)

    expect(storage.listKeys('inbox')).toHaveLength(2)
    expect(storage.listKeys('published')).toHaveLength(0)

    const stored = await repo.findById(receipt.id)
    expect(stored?.files).toHaveLength(2)
  })

  it('saves note and external link submissions without requiring any file', async () => {
    const repo = new FakeSubmissionRepository()
    const storage = new FakeFileStorageGateway()
    const useCase = new SubmitContributionUseCase(repo, storage)

    const receipt = await useCase.execute({
      mode: 'note',
      note: 'Google Drive folder: https://drive.google.com/drive/folders/example-2025',
      files: []
    })

    expect(receipt.contributorName).toBe('Anonymous')
    expect(receipt.note).toBe(
      'Google Drive folder: https://drive.google.com/drive/folders/example-2025'
    )
    expect(receipt.fileCount).toBe(0)
    expect(receipt.files).toEqual([])
    expect(storage.listKeys('inbox')).toHaveLength(0)
    expect(storage.listKeys('published')).toHaveLength(0)
  })

  it('saves combined files, notes, and optional contributor handle under one entry', async () => {
    const repo = new FakeSubmissionRepository()
    const storage = new FakeFileStorageGateway()
    const useCase = new SubmitContributionUseCase(repo, storage)

    const receipt = await useCase.execute({
      mode: 'both',
      contributorName: '@sara_esi',
      note: 'ESI 2024 AI exam + notes',
      files: [{ fileName: 'esi_2024.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }]
    })

    expect(receipt.contributorName).toBe('@sara_esi')
    expect(receipt.note).toBe('ESI 2024 AI exam + notes')
    expect(receipt.fileCount).toBe(1)
    expect(repo.listAll()).toHaveLength(1)
    expect(storage.listKeys('inbox')).toHaveLength(1)
  })

  it('rejects empty and mode-mismatched submissions without writing to storage or the database', async () => {
    const repo = new FakeSubmissionRepository()
    const storage = new FakeFileStorageGateway()
    const useCase = new SubmitContributionUseCase(repo, storage)

    await expect(useCase.execute({ mode: 'note', note: '   ', files: [] })).rejects.toThrow(
      DomainError
    )
    await expect(
      useCase.execute({
        mode: 'note',
        note: 'Should fail because file attached',
        files: [{ fileName: 'a.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }]
      })
    ).rejects.toThrow(DomainError)
    await expect(
      useCase.execute({
        mode: 'files',
        note: 'Disallowed note in files mode',
        files: [{ fileName: 'a.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }]
      })
    ).rejects.toThrow(DomainError)
    await expect(
      useCase.execute({ mode: 'both', note: 'Missing file', files: [] })
    ).rejects.toThrow(DomainError)
    expect(repo.listAll()).toHaveLength(0)
    expect(storage.listKeys('inbox')).toHaveLength(0)
  })

  it('rolls back all saved inbox files if database persistence fails', async () => {
    const repo = new FakeSubmissionRepository()
    const storage = new FakeFileStorageGateway()
    const useCase = new SubmitContributionUseCase(repo, storage)
    repo.failNextCreate('DB connection dropped')

    await expect(
      useCase.execute({
        mode: 'both',
        note: 'Should roll back files',
        files: [
          { fileName: 'one.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF },
          { fileName: 'two.png', mimeType: 'image/png', bytes: SAMPLE_PNG }
        ]
      })
    ).rejects.toThrow('DB connection dropped')

    expect(storage.listKeys('inbox')).toHaveLength(0)
    expect(repo.listAll()).toHaveLength(0)
  })

  it('rolls back earlier inbox files if a subsequent file write fails', async () => {
    const repo = new FakeSubmissionRepository()
    const storage = new FailOnSecondSaveStorageGateway()
    const useCase = new SubmitContributionUseCase(repo, storage)

    await expect(
      useCase.execute({
        mode: 'files',
        files: [
          { fileName: 'first.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF },
          { fileName: 'second.png', mimeType: 'image/png', bytes: SAMPLE_PNG }
        ]
      })
    ).rejects.toThrow('Disk full')

    expect(storage.listKeys('inbox')).toHaveLength(0)
    expect(repo.listAll()).toHaveLength(0)
  })
})
