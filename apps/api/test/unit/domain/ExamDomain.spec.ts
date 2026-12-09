import {
  EXAM_YEAR_MIN,
  examPaperFilterSchema,
  examPaperMetadataSchema,
  getExamYearMax
} from 'contracts'
import { describe, expect, it } from 'vitest'

import {
  assertValidExamYear,
  assertValidPdfUpload,
  buildExamDownloadFilename,
  DomainError
} from '../../../src/domain'

const VALID_PDF_BYTES = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

describe('Exam domain rules', () => {
  it('builds clean OS safe ASCII filenames with diacritics normalized', () => {
    const filename = buildExamDownloadFilename({
      universityName: 'ESI Sidi Bel Abbès',
      year: 2025,
      specialtyName: 'Artificial Intelligence & NLP',
      coeff: 3,
      language: 'FR'
    })

    expect(filename).toBe('ESI-Sidi-Bel-Abbes_2025_Artificial-Intelligence-NLP_Coeff3_FR.pdf')
  })

  it('accepts valid PDF uploads and rejects spoofed or non PDF files', () => {
    expect(() => {
      assertValidPdfUpload({
        fileName: 'exam.pdf',
        mimeType: 'application/pdf',
        bytes: VALID_PDF_BYTES
      })
    }).not.toThrow()

    expect(() => {
      assertValidPdfUpload({
        fileName: 'photo.jpg',
        mimeType: 'image/jpeg',
        bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00])
      })
    }).toThrow(DomainError)

    expect(() => {
      assertValidPdfUpload({
        fileName: 'renamed-image.pdf',
        mimeType: 'application/pdf',
        bytes: new TextEncoder().encode('not actually a pdf')
      })
    }).toThrow(/not a valid PDF document/)
  })

  it('enforces exam years from 2017 up to the current year', () => {
    const currentYear = getExamYearMax()

    expect(() => {
      assertValidExamYear(EXAM_YEAR_MIN)
      assertValidExamYear(currentYear)
    }).not.toThrow()

    expect(() => {
      assertValidExamYear(EXAM_YEAR_MIN - 1)
    }).toThrow(DomainError)

    expect(() => {
      assertValidExamYear(currentYear + 1)
    }).toThrow(DomainError)

    expect(() => {
      assertValidExamYear(2024.5)
    }).toThrow(DomainError)

    const baseMeta = {
      universityId: 'u1',
      specialtyId: 's1',
      coeff: 3,
      language: 'FR',
      materialIds: ['m1']
    }

    expect(examPaperMetadataSchema.safeParse({ ...baseMeta, year: '2017' }).success).toBe(true)
    expect(examPaperMetadataSchema.safeParse({ ...baseMeta, year: currentYear }).success).toBe(true)
    expect(examPaperMetadataSchema.safeParse({ ...baseMeta, year: '2016' }).success).toBe(false)
    expect(examPaperMetadataSchema.safeParse({ ...baseMeta, year: currentYear + 1 }).success).toBe(
      false
    )
    expect(examPaperMetadataSchema.safeParse({ ...baseMeta, year: 'abc' }).success).toBe(false)
    expect(examPaperMetadataSchema.safeParse({ ...baseMeta, year: '' }).success).toBe(false)
    expect(examPaperFilterSchema.safeParse({ year: undefined }).success).toBe(true)
  })
})
