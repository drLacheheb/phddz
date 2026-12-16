import { describe, expect, it } from 'vitest'

import {
  DeleteSubmissionUseCase,
  DownloadSubmissionArchiveUseCase,
  GetAdminSubmissionUseCase,
  GetSubmissionFileUseCase,
  ListAdminSubmissionsUseCase,
  PurgeSubmissionFilesUseCase,
  SubmitContributionUseCase,
  UpdateAdminSubmissionUseCase
} from '../../../src/application/use-cases'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'
import { FakeSubmissionRepository } from '../../mocks/FakeSubmissionRepository'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const SAMPLE_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02])

function createHarness() {
  const repo = new FakeSubmissionRepository()
  const storage = new FakeFileStorageGateway()
  return {
    repo,
    storage,
    submit: new SubmitContributionUseCase(repo, storage),
    list: new ListAdminSubmissionsUseCase(repo),
    get: new GetAdminSubmissionUseCase(repo),
    update: new UpdateAdminSubmissionUseCase(repo),
    getFile: new GetSubmissionFileUseCase(repo, storage),
    downloadArchive: new DownloadSubmissionArchiveUseCase(repo, storage),
    purgeFiles: new PurgeSubmissionFilesUseCase(repo, storage),
    remove: new DeleteSubmissionUseCase(repo, storage)
  }
}

describe('Admin submissions use cases', () => {
  it('lists submissions newest first with accurate status counts and search filtering', async () => {
    const h = createHarness()

    const first = await h.submit.execute({
      mode: 'note',
      contributorName: '@karim',
      note: 'Drive link for Constantine 2024',
      files: []
    })
    await new Promise((resolve) => setTimeout(resolve, 5))
    const second = await h.submit.execute({
      mode: 'both',
      contributorName: '@amina_esi',
      note: 'USTHB 2025 AI exam scans',
      files: [
        { fileName: 'usthb_ai.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF },
        { fileName: 'page2.png', mimeType: 'image/png', bytes: SAMPLE_PNG }
      ]
    })

    await h.update.execute({ id: first.id, status: 'done', adminNote: 'Verified and formatted' })

    const all = await h.list.execute()
    expect(all.items.map((item) => item.id)).toEqual([second.id, first.id])
    expect(all.counts).toEqual({ all: 2, new: 1, reviewed: 0, done: 1, archived: 0 })

    const filteredByStatus = await h.list.execute({ status: 'new' })
    expect(filteredByStatus.items.map((item) => item.id)).toEqual([second.id])
    expect(filteredByStatus.counts.done).toBe(1)

    const filteredByFilename = await h.list.execute({ query: 'page2.png' })
    expect(filteredByFilename.items.map((item) => item.id)).toEqual([second.id])

    const paged = await h.list.execute({ page: 2, pageSize: 1 })
    expect(paged.items.map((item) => item.id)).toEqual([first.id])
    expect(paged.counts).toEqual({ all: 2, new: 1, reviewed: 0, done: 1, archived: 0 })
    expect(paged.pagination).toEqual({
      page: 2,
      pageSize: 1,
      totalItems: 2,
      totalPages: 2,
      hasPreviousPage: true,
      hasNextPage: false
    })
  })

  it('downloads single raw files and bundles all files into a ZIP archive', async () => {
    const h = createHarness()
    const created = await h.submit.execute({
      mode: 'files',
      contributorName: '@amina_esi',
      files: [
        { fileName: 'coeff1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF },
        { fileName: 'scan.png', mimeType: 'image/png', bytes: SAMPLE_PNG }
      ]
    })

    const detail = await h.get.execute(created.id)
    expect(detail.fileCount).toBe(2)
    expect(detail.totalFileSizeBytes).toBe(SAMPLE_PDF.byteLength + SAMPLE_PNG.byteLength)

    const firstFile = detail.files[0]
    expect(firstFile).toBeDefined()
    const single = await h.getFile.execute({
      submissionId: created.id,
      fileId: firstFile?.id ?? ''
    })
    expect(single.mimeType).toBe('application/pdf')
    expect(single.downloadFilename).toBe('coeff1.pdf')
    const openedSingle = await single.openStream()
    expect(new Uint8Array(await new Response(openedSingle?.stream).arrayBuffer())).toEqual(
      SAMPLE_PDF
    )

    const archive = await h.downloadArchive.execute(created.id)
    expect(archive.downloadFilename).toMatch(/^submission_amina-esi_.*\.zip$/)
    expect(archive.bytes.slice(0, 4)).toEqual(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))
  })

  it('purges raw files from inbox without touching published catalog storage (CON-1)', async () => {
    const h = createHarness()
    await h.storage.save({
      bucket: 'published',
      storageKey: 'exam_published_1.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })

    const created = await h.submit.execute({
      mode: 'both',
      contributorName: '@nadia',
      note: 'Clean scans',
      files: [
        { fileName: 'raw1.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF },
        { fileName: 'raw2.png', mimeType: 'image/png', bytes: SAMPLE_PNG }
      ]
    })
    expect(h.storage.listKeys('inbox')).toHaveLength(2)

    const purged = await h.purgeFiles.execute(created.id)
    expect(purged.purgedCount).toBe(2)
    expect(purged.submission.fileCount).toBe(0)
    expect(purged.submission.filesPurgedAt).not.toBeNull()
    expect(h.storage.listKeys('inbox')).toHaveLength(0)
    expect(h.storage.listKeys('published')).toEqual(['exam_published_1.pdf'])

    // Idempotent second purge returns 0
    const repeat = await h.purgeFiles.execute(created.id)
    expect(repeat.purgedCount).toBe(0)

    await expect(h.downloadArchive.execute(created.id)).rejects.toThrow(/No raw files/i)
  })

  it('deletes a submission and its inbox files while leaving published storage untouched', async () => {
    const h = createHarness()
    await h.storage.save({
      bucket: 'published',
      storageKey: 'exam_published_keep.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })

    const created = await h.submit.execute({
      mode: 'files',
      files: [{ fileName: 'raw.pdf', mimeType: 'application/pdf', bytes: SAMPLE_PDF }]
    })
    expect(h.storage.listKeys('inbox')).toHaveLength(1)

    await h.remove.execute(created.id)
    expect(await h.repo.findById(created.id)).toBeNull()
    expect(h.storage.listKeys('inbox')).toHaveLength(0)
    expect(h.storage.listKeys('published')).toEqual(['exam_published_keep.pdf'])
  })
})
