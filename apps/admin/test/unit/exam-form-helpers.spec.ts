import { EXAM_YEAR_MIN, getExamYearMax } from 'contracts'
import { describe, expect, it } from 'vitest'

import {
  buildInitialExamForm,
  type ExamFormState,
  previewCleanFilename,
  sanitizeExamYearInput,
  validateExamForm
} from '../../src/modules/exams/lib/exam-form-helpers'

function createValidForm(overrides: Partial<ExamFormState> = {}): ExamFormState {
  return {
    universityId: 'u1',
    specialtyId: 's1',
    year: '2025',
    coeff: 3,
    language: 'FR',
    materialIds: ['m1'],
    file: new File(['%PDF-1.7\n%%EOF'], 'exam.pdf', { type: 'application/pdf' }),
    ...overrides
  }
}

describe('Admin exam form helpers', () => {
  it.each([
    { raw: '2025', expected: '2025' },
    { raw: '20a2b5', expected: '2025' },
    { raw: '2025999', expected: '2025' },
    { raw: '-1e4', expected: '14' }
  ])('sanitizes year input "$raw" to "$expected"', ({ raw, expected }) => {
    expect(sanitizeExamYearInput(raw)).toBe(expected)
  })

  it('defaults a new exam form to the current year, coeff 3, and FR', () => {
    const initial = buildInitialExamForm(null)

    expect(initial.year).toBe(String(getExamYearMax()))
    expect(initial.coeff).toBe(3)
    expect(initial.language).toBe('FR')
  })

  it('requires a PDF attachment in create mode but allows omitting it in edit mode', () => {
    const withoutFile = createValidForm({ file: null })

    expect('errorKey' in validateExamForm(withoutFile, 'create')).toBe(true)
    expect('payload' in validateExamForm(withoutFile, 'edit')).toBe(true)
  })

  it.each(['', '2016', String(getExamYearMax() + 1), '202'])(
    'rejects invalid year "%s" during form validation',
    (invalidYear) => {
      const result = validateExamForm(createValidForm({ year: invalidYear }), 'create')

      expect('errorKey' in result).toBe(true)
    }
  )

  it('accepts boundary year 2017 and returns a typed payload', () => {
    const result = validateExamForm(createValidForm({ year: String(EXAM_YEAR_MIN) }), 'create')

    expect('payload' in result).toBe(true)
    if ('payload' in result) {
      expect(result.payload.year).toBe(EXAM_YEAR_MIN)
    }
  })

  it('previews ASCII filenames and returns null when year is out of range', () => {
    expect(
      previewCleanFilename({
        universityName: 'ESI Sidi Bel Abbès',
        year: '2025',
        specialtyName: 'AI & Data',
        coeff: 3,
        language: 'FR'
      })
    ).toBe('ESI-Sidi-Bel-Abbes_2025_AI-Data_Coeff3_FR.pdf')

    expect(
      previewCleanFilename({
        universityName: 'USTHB',
        year: '2016',
        specialtyName: 'AI',
        coeff: 1,
        language: 'EN'
      })
    ).toBeNull()
  })
})
