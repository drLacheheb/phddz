import { describe, expect, it } from 'vitest'

import {
  buildInitialCoursePackForm,
  collectNonZeroSheetParts,
  formatCoursePackLabel,
  formatCoursePackSubtitle,
  moveItemInList,
  validateCoursePackForm
} from '../../src/modules/courses/lib/course-form-helpers'

const FIXED_DATE = new Date('2026-06-15T12:00:00Z')

describe('course form helpers', () => {
  it('sets the default semester, language and track for a new pack', () => {
    const fresh = buildInitialCoursePackForm(null)
    expect(fresh.semester).toBe('S5')
    expect(fresh.language).toBe('FR')
    expect(fresh.track).toBe('LMD')
  })

  it('hydrates an existing pack with no track', () => {
    const hydrated = buildInitialCoursePackForm({
      id: 'pack-1',
      universityId: 'u1',
      universityName: 'USTHB',
      materialId: 'm1',
      materialName: 'Compilation',
      semester: 'S4',
      academicYear: '2024/2025',
      language: 'EN',
      track: null,
      counts: { cours: 1, td: 2, tp: 0, total: 3 },
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z'
    })

    expect(hydrated).toEqual({
      universityId: 'u1',
      materialId: 'm1',
      semester: 'S4',
      academicYear: '2024/2025',
      language: 'EN',
      track: ''
    })
  })

  it.each([
    { fields: { universityId: '' }, errorKey: 'courses.form.selectUniversityError' },
    { fields: { materialId: '' }, errorKey: 'courses.form.selectMaterialError' },
    {
      fields: { academicYear: '2024/2026', track: '' },
      errorKey: 'courses.form.invalidAcademicYearError'
    }
  ] as const)('reports $errorKey', ({ fields, errorKey }) => {
    const result = validateCoursePackForm(
      {
        universityId: 'u1',
        materialId: 'm1',
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'FR',
        track: 'LMD',
        ...fields
      },
      FIXED_DATE
    )
    expect(result).toEqual({ errorKey })
  })
  it('converts an empty track into null', () => {
    expect(
      validateCoursePackForm(
        {
          universityId: 'u1',
          materialId: 'm1',
          semester: 'S5',
          academicYear: '2024/2025',
          language: 'FR',
          track: ''
        },
        FIXED_DATE
      )
    ).toEqual({
      payload: {
        universityId: 'u1',
        materialId: 'm1',
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'FR',
        track: null
      }
    })
  })
  it('formats the pack label', () => {
    expect(
      formatCoursePackLabel({
        materialName: 'Compilation',
        universityName: 'USTHB',
        semester: 'S5'
      })
    ).toBe('Compilation (USTHB · S5)')
  })
  it('includes the optional track in the subtitle', () => {
    expect(
      formatCoursePackSubtitle({
        universityName: 'USTHB',
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'FR',
        track: 'LMD'
      })
    ).toBe('USTHB · S5 · 2024/2025 · FR · LMD')

    expect(
      formatCoursePackSubtitle({
        universityName: 'USTHB',
        semester: 'S5',
        academicYear: '2024/2025',
        language: 'EN',
        track: null
      })
    ).toBe('USTHB · S5 · 2024/2025 · EN')
  })
  it('omits zero sheet counts', () => {
    expect(
      collectNonZeroSheetParts(
        { cours: 1, td: 0, tp: 2, total: 3 },
        { cours: '1 Cours', td: '0 TDs', tp: '2 TPs' }
      )
    ).toEqual(['1 Cours', '2 TPs'])
  })
  it('moves an item to the end', () => {
    expect(moveItemInList(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a'])
  })
  it('ignores an invalid move', () => {
    expect(moveItemInList(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c'])
  })
})
