import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { LocalFileStorageGateway } from '../../../src/infrastructure/gateways'

const SAMPLE_PDF = new TextEncoder().encode('%PDF-1.7 sample')
const createdDirs: string[] = []

async function createStorageFixture() {
  const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'phddz-storage-'))
  createdDirs.push(tempRoot)
  return { tempRoot, gateway: new LocalFileStorageGateway(tempRoot) }
}

afterEach(async () => {
  await Promise.all(createdDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

describe('LocalFileStorageGateway', () => {
  it('stores, stats, streams byte ranges, and reads files inside their isolated bucket', async () => {
    const { gateway } = await createStorageFixture()
    const saved = await gateway.save({
      bucket: 'published',
      storageKey: 'exam-123.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })

    const loaded = await gateway.read('published', 'exam-123.pdf')
    const fileStat = await gateway.stat('published', 'exam-123.pdf')
    const partial = await gateway.readStream('published', 'exam-123.pdf', { start: 0, end: 7 })

    expect(saved.sizeBytes).toBe(SAMPLE_PDF.byteLength)
    expect(new TextDecoder().decode(loaded ?? undefined)).toBe('%PDF-1.7 sample')
    expect(fileStat?.sizeBytes).toBe(SAMPLE_PDF.byteLength)
    expect(fileStat?.etag).toMatch(/^"[0-9a-f]{32}"$/)
    expect(fileStat?.lastModified).toBeInstanceOf(Date)
    expect(partial?.contentLength).toBe(8)
    expect(await new Response(partial?.stream).text()).toBe('%PDF-1.7')
    expect(await gateway.exists('inbox', 'exam-123.pdf')).toBe(false)
    expect(await gateway.stat('inbox', 'exam-123.pdf')).toBeNull()
    expect(await gateway.readStream('inbox', 'exam-123.pdf')).toBeNull()
  })

  it('deletes an existing file and returns false when already removed', async () => {
    const { gateway } = await createStorageFixture()
    await gateway.save({
      bucket: 'published',
      storageKey: 'exam-123.pdf',
      content: SAMPLE_PDF,
      contentType: 'application/pdf'
    })

    const deletedFirst = await gateway.delete('published', 'exam-123.pdf')
    const deletedSecond = await gateway.delete('published', 'exam-123.pdf')

    expect(deletedFirst).toBe(true)
    expect(deletedSecond).toBe(false)
    expect(await gateway.read('published', 'exam-123.pdf')).toBeNull()
  })

  it.each(['../escape.pdf', 'nested/file.pdf', '..\\escape.pdf'])(
    'rejects unsafe storage key %s',
    async (unsafeKey) => {
      const { gateway } = await createStorageFixture()

      await expect(
        gateway.save({ bucket: 'inbox', storageKey: unsafeKey, content: SAMPLE_PDF })
      ).rejects.toThrow('Invalid storage key')
    }
  )

  it('rethrows unexpected filesystem errors instead of returning null', async () => {
    const { tempRoot, gateway } = await createStorageFixture()
    await mkdir(path.join(tempRoot, 'published', 'unexpected-dir'), { recursive: true })

    await expect(gateway.read('published', 'unexpected-dir')).rejects.toThrow()
    await expect(gateway.stat('published', 'unexpected-dir')).rejects.toThrow()
    await expect(gateway.readStream('published', 'unexpected-dir')).rejects.toThrow()
  })
})
