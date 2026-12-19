import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'

import {
  assertValidSubmissionStatus,
  buildSafeDownloadFilename,
  buildSubmissionArchiveFilename,
  buildZipArchive,
  matchesSubmissionSearchQuery,
  normalizeAdminNote
} from '../../../src/domain'

describe('ZIP archive builder & submission triage domain rules', () => {
  it('builds a valid PKZIP archive with deduplicated filenames, UTF-8 names, and EOCD footer', () => {
    const fileA = new TextEncoder().encode('%PDF-1.7\npage1')
    const fileB = new TextEncoder().encode('%PDF-1.7\npage2')
    const fileC = new TextEncoder().encode('%PDF-1.7\npage3')

    const archive = buildZipArchive([
      { filename: 'USTHB_2025.pdf', bytes: fileA },
      { filename: '../nested/USTHB_2025.pdf', bytes: fileB },
      { filename: 'résumé_الذكاء.pdf', bytes: fileC }
    ])

    const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength)
    expect(view.getUint32(0, true)).toBe(0x04034b50)
    expect(view.getUint32(archive.byteLength - 22, true)).toBe(0x06054b50)
    expect(view.getUint16(archive.byteLength - 12, true)).toBe(3)

    const extracted = unzipSync(archive)
    expect(Object.keys(extracted)).toEqual([
      'USTHB_2025.pdf',
      'USTHB_2025 (2).pdf',
      'résumé_الذكاء.pdf'
    ])
    expect(new TextDecoder().decode(extracted['USTHB_2025.pdf'])).toBe('%PDF-1.7\npage1')
    expect(new TextDecoder().decode(extracted['USTHB_2025 (2).pdf'])).toBe('%PDF-1.7\npage2')
    expect(new TextDecoder().decode(extracted['résumé_الذكاء.pdf'])).toBe('%PDF-1.7\npage3')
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
