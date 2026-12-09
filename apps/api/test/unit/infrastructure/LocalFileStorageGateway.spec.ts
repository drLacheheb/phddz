import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { LocalFileStorageGateway } from '../../../src/infrastructure/gateways'

describe('LocalFileStorageGateway', () => {
  let tempRoot: string
  let gateway: LocalFileStorageGateway

  beforeEach(async () => {
    tempRoot = await mkdtemp(path.join(os.tmpdir(), 'phddz-storage-'))
    gateway = new LocalFileStorageGateway(tempRoot)
  })

  afterEach(async () => {
    await rm(tempRoot, { recursive: true, force: true })
  })

  it('stores, reads, and deletes files strictly inside isolated buckets', async () => {
    const samplePdf = new TextEncoder().encode('%PDF-1.7 sample')

    const saved = await gateway.save('published', 'exam-123.pdf', samplePdf)
    expect(saved.sizeBytes).toBe(samplePdf.byteLength)
    expect(await gateway.exists('published', 'exam-123.pdf')).toBe(true)
    expect(await gateway.exists('inbox', 'exam-123.pdf')).toBe(false)

    const loaded = await gateway.read('published', 'exam-123.pdf')
    expect(loaded).not.toBeNull()
    expect(new TextDecoder().decode(loaded ?? undefined)).toBe('%PDF-1.7 sample')

    expect(await gateway.delete('published', 'exam-123.pdf')).toBe(true)
    expect(await gateway.exists('published', 'exam-123.pdf')).toBe(false)
    expect(await gateway.read('published', 'exam-123.pdf')).toBeNull()
    expect(await gateway.delete('published', 'exam-123.pdf')).toBe(false)
  })

  it('rejects path traversal keys', async () => {
    const bytes = new Uint8Array([1, 2, 3])
    await expect(gateway.save('inbox', '../escape.pdf', bytes)).rejects.toThrow(
      'Invalid storage key'
    )
  })

  it('rethrows unexpected filesystem errors instead of silently returning null', async () => {
    await mkdir(path.join(tempRoot, 'published', 'unexpected-dir'), { recursive: true })
    await expect(gateway.read('published', 'unexpected-dir')).rejects.toThrow()
  })
})
