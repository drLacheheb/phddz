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
const FIXED_REFERENCE_DATE = new Date('2026-06-15T12:00:00Z')
const BASE_METADATA = {
  universityId: 'u1',
  specialtyId: 's1',
  coeff: 3,
  language: 'FR',
  materialIds: ['m1']
} as const

describe('Exam download filenames', () => {
  it('builds clean ASCII filenames with diacritics normalized', () => {
    const filename = buildExamDownloadFilename({
      universityName: 'ESI Sidi Bel Abbès',
      year: 2025,
      specialtyName: 'Artificial Intelligence & NLP',
      coeff: 3,
      language: 'FR'
    })

    expect(filename).toBe('ESI-Sidi-Bel-Abbes_2025_Artificial-Intelligence-NLP_Coeff3_FR.pdf')
  })
})

describe('PDF upload validation', () => {
  it('accepts genuine PDF documents with a valid magic header', () => {
    expect(() => {
      assertValidPdfUpload({
        fileName: 'exam.pdf',
        mimeType: 'application/pdf',
        bytes: VALID_PDF_BYTES
      })
    }).not.toThrow()
  })

  it.each([
    {
      label: 'non PDF image upload',
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00])
    },
    {
      label: 'renamed file lacking the PDF header',
      fileName: 'renamed-image.pdf',
      mimeType: 'application/pdf',
      bytes: new TextEncoder().encode('not actually a pdf')
    },
    {
      label: 'empty file upload',
      fileName: 'empty.pdf',
      mimeType: 'application/pdf',
      bytes: new Uint8Array()
    }
  ])('rejects $label', ({ fileName, mimeType, bytes }) => {
    expect(() => {
      assertValidPdfUpload({ fileName, mimeType, bytes })
    }).toThrow(DomainError)
  })
})

describe('Exam year boundaries', () => {
  it.each([EXAM_YEAR_MIN, 2022, 2026])(
    'accepts valid year %i for a fixed clock in 2026',
    (year) => {
      expect(() => {
        assertValidExamYear(year, FIXED_REFERENCE_DATE)
      }).not.toThrow()
    }
  )

  it.each([EXAM_YEAR_MIN - 1, 2027, 2024.5, Number.NaN])(
    'rejects invalid year %s for a fixed clock in 2026',
    (year) => {
      expect(() => {
        assertValidExamYear(year, FIXED_REFERENCE_DATE)
      }).toThrow(DomainError)
    }
  )

  it.each([
    { input: '2017', expected: true },
    { input: getExamYearMax(), expected: true },
    { input: '2016', expected: false },
    { input: getExamYearMax() + 1, expected: false },
    { input: 'abc', expected: false },
    { input: '', expected: false }
  ])('metadata schema validates year input $input as $expected', ({ input, expected }) => {
    const result = examPaperMetadataSchema.safeParse({ ...BASE_METADATA, year: input })

    expect(result.success).toBe(expected)
  })

  it('filter schema allows omitting the year filter', () => {
    const result = examPaperFilterSchema.safeParse({ year: undefined })

    expect(result.success).toBe(true)
  })
})
