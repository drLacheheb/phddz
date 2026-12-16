import {
  extractPublicResourceId,
  getCoursePackDetailPath,
  getCoursePackSlug,
  getCourseSheetFilePath,
  getExamDetailPath,
  getExamFilePath,
  getExamSlug,
  PUBLIC_SHORT_ID_LENGTH
} from 'contracts'
import { describe, expect, it } from 'vitest'

import { generatePublicShortId } from '../../../src/domain/shared/generatePublicShortId'

describe('generatePublicShortId and hybrid slug URLs', () => {
  it('generates unique 10-character lowercase alphanumeric short IDs', () => {
    const generated = new Set<string>()
    for (let index = 0; index < 500; index++) {
      const id = generatePublicShortId()
      expect(id).toHaveLength(PUBLIC_SHORT_ID_LENGTH)
      expect(id).toMatch(/^[a-z0-9]{10}$/)
      generated.add(id)
    }
    expect(generated.size).toBe(500)
  })

  it('builds readable exam and course pack hybrid slug paths and preserves key metadata', () => {
    const examPath = getExamDetailPath({
      id: 'k7m2p9x4q1',
      universityName: 'USTHB',
      specialtyName: 'Artificial Intelligence',
      year: 2025,
      coeff: 3
    })
    expect(examPath).toBe('/exams/usthb-artificial-intelligence-2025-coeff-3-k7m2p9x4q1')

    const longExamSlug = getExamSlug({
      id: 'a8b9c0d1e2',
      universityName: 'Université Constantine 2 — Abdelhamid Mehri',
      specialtyName: 'Software Engineering & Distributed Systems Architecture',
      year: 2025,
      coeff: 1
    })
    expect(longExamSlug).toContain('universite-constantine-2')
    expect(longExamSlug.endsWith('-2025-coeff-1-a8b9c0d1e2')).toBe(true)

    const coursePath = getCoursePackDetailPath(
      {
        id: 'r4n8v2q1m3',
        universityName: 'USTHB',
        materialName: 'C++ & Algorithms',
        semester: 'S5',
        academicYear: '2024/2025'
      },
      'sheet-42'
    )
    expect(coursePath).toBe(
      '/courses/usthb-c-plus-plus-and-algorithms-s5-2024-2025-r4n8v2q1m3?sheet=sheet-42'
    )

    const arabicOnlySlug = getCoursePackSlug({
      id: 'z9y8x7w6v5',
      universityName: 'جامعة الجزائر',
      materialName: 'الخوارزميات',
      semester: 'S3',
      academicYear: '2024/2025'
    })
    expect(arabicOnlySlug).toBe('s3-2024-2025-z9y8x7w6v5')
  })

  it('extracts both new short IDs and legacy UUIDs from hybrid slugs or raw IDs', () => {
    expect(extractPublicResourceId('usthb-artificial-intelligence-2025-coeff-3-k7m2p9x4q1')).toBe(
      'k7m2p9x4q1'
    )
    expect(extractPublicResourceId('outdated-slug-k7m2p9x4q1')).toBe('k7m2p9x4q1')
    expect(extractPublicResourceId('K7M2P9X4Q1')).toBe('k7m2p9x4q1')

    const legacyUuid = 'f8579891-f029-4b61-b90a-3614b7b20ce7'
    expect(extractPublicResourceId(legacyUuid)).toBe(legacyUuid)
    expect(extractPublicResourceId(`usthb-ai-2025-coeff-3-${legacyUuid}`)).toBe(legacyUuid)
    expect(extractPublicResourceId('does-not-exist')).toBe('does-not-exist')
  })

  it('builds clean public /files PDF URLs for exams and course sheets', () => {
    expect(
      getExamFilePath({
        id: 'k7m2p9x4q1',
        downloadFilename: 'USTHB_2025_AI_Coeff3_FR.pdf'
      })
    ).toBe('/files/exams/k7m2p9x4q1/USTHB_2025_AI_Coeff3_FR.pdf')
    expect(
      getExamFilePath(
        {
          id: 'k7m2p9x4q1',
          downloadFilename: 'USTHB_2025_AI_Coeff3_FR.pdf'
        },
        true
      )
    ).toBe('/files/exams/k7m2p9x4q1/USTHB_2025_AI_Coeff3_FR.pdf?download=1')

    expect(
      getCourseSheetFilePath({
        coursePackId: 'r4n8v2q1m3',
        id: 'a1b2c3d4e5',
        downloadFilename: 'USTHB_S5_Compilation_TD-01.pdf'
      })
    ).toBe('/files/courses/r4n8v2q1m3/a1b2c3d4e5/USTHB_S5_Compilation_TD-01.pdf')
    expect(
      getCourseSheetFilePath(
        {
          coursePackId: 'r4n8v2q1m3',
          id: 'a1b2c3d4e5',
          downloadFilename: 'USTHB_S5_Compilation_TD-01.pdf'
        },
        true
      )
    ).toBe('/files/courses/r4n8v2q1m3/a1b2c3d4e5/USTHB_S5_Compilation_TD-01.pdf?download=1')
  })
})
