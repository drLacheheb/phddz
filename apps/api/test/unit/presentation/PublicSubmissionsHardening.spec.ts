import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'

import { SubmitContributionUseCase } from '../../../src/application/use-cases'
import { createPublicSubmissionsRoutes } from '../../../src/presentation/http/routes/public/submissions.routes'
import { FakeFileStorageGateway } from '../../mocks/FakeFileStorageGateway'
import { FakeSubmissionRepository } from '../../mocks/FakeSubmissionRepository'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

function buildSubmissionApp() {
  const repo = new FakeSubmissionRepository()
  const storage = new FakeFileStorageGateway()
  const app = new Hono()
  app.route(
    '/api/submissions',
    createPublicSubmissionsRoutes({
      submitContributionUseCase: new SubmitContributionUseCase(repo, storage),
      rateLimit: { maxRequests: 100, windowMs: 60_000 }
    })
  )
  return { app, repo, storage }
}

function postJson(app: Hono, payload: unknown) {
  return app.request('/api/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
}

describe('Public submissions HTTP contract hardening', () => {
  it.each([
    { label: 'missing mode in JSON', payload: { note: 'Hello world' } },
    { label: 'invalid mode in JSON', payload: { mode: 'invalid', note: 'Hello' } },
    { label: 'files mode over JSON', payload: { mode: 'files', note: 'Hello' } },
    { label: 'both mode over JSON', payload: { mode: 'both', note: 'Hello' } },
    { label: 'whitespace-only note', payload: { mode: 'note', note: '   \n\t  ' } },
    { label: 'unknown extra JSON property', payload: { mode: 'note', note: 'Hi', admin: true } }
  ])('rejects $label with 400', async ({ payload }) => {
    const { app, repo } = buildSubmissionApp()
    const res = await postJson(app, payload)
    expect(res.status).toBe(400)
    expect(repo.listAll()).toHaveLength(0)
  })

  it('rejects missing mode, unknown fields, duplicate fields, and mode mismatches in multipart', async () => {
    const { app, repo, storage } = buildSubmissionApp()
    const pdfFile = new File([SAMPLE_PDF], 'exam.pdf', { type: 'application/pdf' })

    const noMode = new FormData()
    noMode.append('files', pdfFile)
    expect((await app.request('/api/submissions', { method: 'POST', body: noMode })).status).toBe(
      400
    )

    const unknownField = new FormData()
    unknownField.append('mode', 'note')
    unknownField.append('note', 'Valid note')
    unknownField.append('injected', 'bad')
    expect(
      (await app.request('/api/submissions', { method: 'POST', body: unknownField })).status
    ).toBe(400)

    const duplicateMode = new FormData()
    duplicateMode.append('mode', 'files')
    duplicateMode.append('mode', 'note')
    duplicateMode.append('files', pdfFile)
    expect(
      (await app.request('/api/submissions', { method: 'POST', body: duplicateMode })).status
    ).toBe(400)

    const filesWithNote = new FormData()
    filesWithNote.append('mode', 'files')
    filesWithNote.append('note', 'Should not be accepted')
    filesWithNote.append('files', pdfFile)
    expect(
      (await app.request('/api/submissions', { method: 'POST', body: filesWithNote })).status
    ).toBe(400)

    const noteWithFile = new FormData()
    noteWithFile.append('mode', 'note')
    noteWithFile.append('note', 'Drive link')
    noteWithFile.append('files', pdfFile)
    expect(
      (await app.request('/api/submissions', { method: 'POST', body: noteWithFile })).status
    ).toBe(400)

    const bothMissingNote = new FormData()
    bothMissingNote.append('mode', 'both')
    bothMissingNote.append('files', pdfFile)
    expect(
      (await app.request('/api/submissions', { method: 'POST', body: bothMissingNote })).status
    ).toBe(400)

    const bothMissingFiles = new FormData()
    bothMissingFiles.append('mode', 'both')
    bothMissingFiles.append('note', 'No files attached')
    expect(
      (await app.request('/api/submissions', { method: 'POST', body: bothMissingFiles })).status
    ).toBe(400)

    expect(repo.listAll()).toHaveLength(0)
    expect(storage.listKeys('inbox')).toHaveLength(0)
  })

  it('aborts chunked oversized JSON streams without Content-Length using 413', async () => {
    const { app, repo } = buildSubmissionApp()
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"mode":"note","note":"'))
        controller.enqueue(new TextEncoder().encode('x'.repeat(70 * 1024)))
        controller.enqueue(new TextEncoder().encode('"}'))
        controller.close()
      }
    })

    interface DuplexRequestInit extends RequestInit {
      duplex: 'half'
    }
    const init: DuplexRequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: stream,
      duplex: 'half'
    }
    const res = await app.request('/api/submissions', init)

    expect(res.status).toBe(413)
    expect(repo.listAll()).toHaveLength(0)
  })
})
