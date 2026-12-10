import {
  academicYearSchema,
  coursePackMetadataSchema,
  getDefaultAcademicYear,
  isValidAcademicYear
} from 'contracts'
import { describe, expect, it } from 'vitest'

import {
  assertValidAcademicYear,
  buildCourseSheetDownloadFilename,
  deriveDefaultSheetTitle,
  DomainError,
  normalizeCourseSheetTitle
} from '../../../src/domain'

const FIXED_FALL_DATE = new Date('2026-10-15T12:00:00Z')
const FIXED_SPRING_DATE = new Date('2026-04-15T12:00:00Z')

describe('Course sheet download filenames', () => {
  it('avoids duplicating category prefix when sheet title already starts with TD', () => {
    const filename = buildCourseSheetDownloadFilename({
      universityName: 'USTHB',
      semester: 'S5',
      materialName: 'Compilation',
      category: 'td',
      title: 'TD02'
    })

    expect(filename).toBe('USTHB_S5_Compilation_TD02.pdf')
  })

  it('normalizes diacritics and includes category prefix when omitted from title', () => {
    const filename = buildCourseSheetDownloadFilename({
      universityName: 'ESI Sidi Bel Abbès',
      semester: 'S8',
      materialName: 'Systèmes Distribués',
      category: 'cours',
      title: 'Chapitre 1: Horloges Logiques'
    })

    expect(filename).toBe(
      'ESI-Sidi-Bel-Abbes_S8_Systemes-Distribues_Cours_Chapitre-1-Horloges-Logiques.pdf'
    )
  })
})

describe('Course sheet titles', () => {
  it('derives clean titles from uploaded PDF filenames', () => {
    expect(deriveDefaultSheetTitle('TD_01-Lexical_Analysis.PDF')).toBe('TD 01 Lexical Analysis')
    expect(deriveDefaultSheetTitle('   .pdf')).toBe('Untitled Sheet')
  })

  it('normalizes whitespace and rejects empty or oversized titles', () => {
    expect(normalizeCourseSheetTitle('  TD 02:   LL(1) Parsing  ')).toBe('TD 02: LL(1) Parsing')
    expect(() => normalizeCourseSheetTitle('   ')).toThrow(DomainError)
    expect(() => normalizeCourseSheetTitle('a'.repeat(161))).toThrow(DomainError)
  })
})

describe('Academic year validation', () => {
  it('computes default academic year from calendar month', () => {
    expect(getDefaultAcademicYear(FIXED_FALL_DATE)).toBe('2026/2027')
    expect(getDefaultAcademicYear(FIXED_SPRING_DATE)).toBe('2025/2026')
  })

  it.each(['2010/2011', '2024/2025', '2026/2027'])(
    'accepts valid academic year %s in 2026',
    (academicYear) => {
      expect(isValidAcademicYear(academicYear, FIXED_FALL_DATE)).toBe(true)
      expect(() => {
        assertValidAcademicYear(academicYear, FIXED_FALL_DATE)
      }).not.toThrow()
    }
  )

  it.each(['2009/2010', '2024/2026', '2025/2024', '2027/2028', '2025', 'abc/def'])(
    'rejects invalid academic year %s in 2026',
    (academicYear) => {
      expect(isValidAcademicYear(academicYear, FIXED_FALL_DATE)).toBe(false)
      expect(() => {
        assertValidAcademicYear(academicYear, FIXED_FALL_DATE)
      }).toThrow(DomainError)
    }
  )

  it('normalizes optional track to null in metadata schema', () => {
    const parsed = coursePackMetadataSchema.parse({
      universityId: 'u1',
      materialId: 'm1',
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR'
    })

    expect(parsed.track).toBeNull()
    expect(academicYearSchema.safeParse('2024/2025').success).toBe(true)
  })
})
