import { describe, expect, it } from 'vitest'

import {
  assertValidSubmissionStatus,
  buildSafeDownloadFilename,
  buildSubmissionArchiveFilename,
  buildZipArchive,
  computeCrc32,
  matchesSubmissionSearchQuery,
  normalizeAdminNote
} from '../../../src/domain'

function readZipEntryNames(archive: Uint8Array): { name: string; content: Uint8Array }[] {
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength)
  const decoder = new TextDecoder()
  const entries: { name: string; content: Uint8Array }[] = []
  let offset = 0

  while (offset + 4 <= archive.byteLength && view.getUint32(offset, true) === 0x04034b50) {
    const dataSize = view.getUint32(offset + 18, true)
    const nameLen = view.getUint16(offset + 26, true)
    const extraLen = view.getUint16(offset + 28, true)
    const nameStart = offset + 30
    const dataStart = nameStart + nameLen + extraLen
    const name = decoder.decode(archive.subarray(nameStart, nameStart + nameLen))
    const content = archive.subarray(dataStart, dataStart + dataSize)
    entries.push({ name, content })
    offset = dataStart + dataSize
  }

  return entries
}

describe('ZIP archive builder & submission triage domain rules', () => {
  it('computes standard IEEE 802.3 CRC-32 checksums', () => {
    expect(computeCrc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    expect(computeCrc32(new Uint8Array())).toBe(0x00000000)
  })

  it('builds a valid PKZIP STORE archive with deduplicated filenames and EOCD footer', () => {
    const fileA = new TextEncoder().encode('%PDF-1.7\npage1')
    const fileB = new TextEncoder().encode('%PDF-1.7\npage2')

    const archive = buildZipArchive([
      { filename: 'USTHB_2025.pdf', bytes: fileA },
      { filename: '../nested/USTHB_2025.pdf', bytes: fileB }
    ])

    const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength)
    expect(view.getUint32(0, true)).toBe(0x04034b50)
    expect(view.getUint32(archive.byteLength - 22, true)).toBe(0x06054b50)
    expect(view.getUint16(archive.byteLength - 12, true)).toBe(2)

    const parsed = readZipEntryNames(archive)
    expect(parsed.map((item) => item.name)).toEqual(['USTHB_2025.pdf', 'USTHB_2025 (2).pdf'])
    expect(new TextDecoder().decode(parsed[0]?.content)).toBe('%PDF-1.7\npage1')
    expect(new TextDecoder().decode(parsed[1]?.content)).toBe('%PDF-1.7\npage2')
  })

  it('validates submission statuses and normalizes internal curator notes', () => {
    expect(() => {
      assertValidSubmissionStatus('reviewed')
    }).not.toThrow()
    expect(() => {
      assertValidSubmissionStatus('invalid')
    }).toThrow(/valid submission status/i)

    expect(normalizeAdminNote('   ')).toBeNull()
    expect(normalizeAdminNote('  Ready for publishing  ')).toBe('Ready for publishing')
    expect(() => normalizeAdminNote('a'.repeat(4001))).toThrow(/cannot exceed/i)
  })

  it('sanitizes download filenames and builds clean archive names', () => {
    expect(buildSafeDownloadFilename('dir/exam"2025;\r\n.pdf')).toBe('exam_2025_.pdf')
    expect(buildSafeDownloadFilename('   ', 'fallback.bin')).toBe('fallback.bin')
    expect(buildSubmissionArchiveFilename('abcdef12-3456', '@amina_esi')).toBe(
      'submission_amina-esi_abcdef12.zip'
    )
  })

  it('matches search queries across contributor, note, admin note, and filenames', () => {
    const candidate = {
      contributorName: '@amina_esi',
      note: 'USTHB 2025 AI exam scans + Drive folder',
      adminNote: 'Ready for publishing',
      filenames: ['USTHB_2025_AI_Coeff3.pdf']
    }

    expect(matchesSubmissionSearchQuery(candidate, '')).toBe(true)
    expect(matchesSubmissionSearchQuery(candidate, 'amina coeff3')).toBe(true)
    expect(matchesSubmissionSearchQuery(candidate, 'publishing')).toBe(true)
    expect(matchesSubmissionSearchQuery(candidate, 'constantine')).toBe(false)
  })
})
