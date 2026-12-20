import type { CoursePackDetailDto, ExamPaperDto } from 'contracts'
import { describe, expect, it } from 'vitest'

import {
  buildPaginationSeo,
  formatSeoDescription,
  formatSeoTitle,
  getOgImageMeta,
  MAX_SEO_DESCRIPTION_LENGTH,
  MAX_SEO_TITLE_LENGTH,
  serializeJsonLd
} from '../../../students/src/modules/seo/lib/seo'
import {
  buildCoursesArchiveSeo,
  buildExamsArchiveSeo
} from '../../../students/src/modules/seo/lib/seo-archive-pages'
import {
  buildCourseDetailSeo,
  buildExamDetailSeo,
  buildMaterialHubSeo
} from '../../../students/src/modules/seo/lib/seo-detail-pages'

const LONG_EXAM_COEFF_3: ExamPaperDto = {
  id: 'exam-constantine-3',
  universityId: 'uni-constantine',
  universityName: 'Université Constantine 2 — Abdelhamid Mehri',
  specialtyId: 'spec-se',
  specialtyName: 'Software Engineering & Distributed Systems',
  year: 2025,
  coeff: 3,
  language: 'FR',
  materials: [
    { id: 'm1', name: 'Distributed Systems' },
    { id: 'm2', name: 'Software Architecture' },
    { id: 'm3', name: 'Algorithms & Complexity' }
  ],
  fileSizeBytes: 256_000,
  downloadFilename: 'constantine2_2025_se_c3.pdf',
  createdAt: '2025-03-01T10:00:00.000Z',
  updatedAt: '2025-03-02T10:00:00.000Z'
}

const LONG_EXAM_COEFF_1: ExamPaperDto = {
  ...LONG_EXAM_COEFF_3,
  id: 'exam-constantine-1',
  coeff: 1
}

const LONG_COURSE_PACK: CoursePackDetailDto = {
  id: 'pack-constantine',
  universityId: 'uni-constantine',
  universityName: 'Université Constantine 2 — Abdelhamid Mehri',
  materialId: 'm1',
  materialName: 'Algorithms & Complexity Analysis',
  semester: 'S5',
  academicYear: '2024/2025',
  language: 'FR',
  track: 'LMD',
  counts: { cours: 4, td: 6, tp: 3, total: 13 },
  sheets: [
    {
      id: 'sheet-1',
      coursePackId: 'pack-constantine',
      category: 'cours',
      title: 'Chapitre 1: Complexité <script>alert(1)</script>',
      displayOrder: 0,
      fileSizeBytes: 120_000,
      downloadFilename: 'ch1.pdf',
      createdAt: '2025-02-01T10:00:00.000Z',
      updatedAt: '2025-02-01T10:00:00.000Z'
    }
  ],
  createdAt: '2025-02-01T10:00:00.000Z',
  updatedAt: '2025-02-10T10:00:00.000Z'
}

describe('Student SEO helpers', () => {
  it('clamps long exam titles to <= 70 chars while keeping Coeff 1 and Coeff 3 distinct', () => {
    const coeff3En = buildExamDetailSeo({
      siteUrl: 'https://phddz.org',
      language: 'en',
      canonicalPath: '/exams/exam-constantine-3',
      exam: LONG_EXAM_COEFF_3
    })
    const coeff1En = buildExamDetailSeo({
      siteUrl: 'https://phddz.org',
      language: 'en',
      canonicalPath: '/exams/exam-constantine-1',
      exam: LONG_EXAM_COEFF_1
    })
    const coeff3Ar = buildExamDetailSeo({
      siteUrl: 'https://phddz.org',
      language: 'ar',
      canonicalPath: '/exams/exam-constantine-3',
      exam: LONG_EXAM_COEFF_3
    })

    expect(coeff3En.title.length).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH)
    expect(coeff1En.title.length).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH)
    expect(coeff3Ar.title.length).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH)
    expect(coeff3En.title).toContain('Coeff 3')
    expect(coeff1En.title).toContain('Coeff 1')
    expect(coeff3En.title).not.toBe(coeff1En.title)
    expect(coeff3En.title.endsWith('| PhDDZ')).toBe(true)
    expect(coeff3Ar.title).toContain('معامل 3')
    expect(coeff3En.description.length).toBeLessThanOrEqual(MAX_SEO_DESCRIPTION_LENGTH)
    expect(coeff3Ar.description.length).toBeLessThanOrEqual(MAX_SEO_DESCRIPTION_LENGTH)
    expect(coeff3Ar.description).not.toContain('المادة')
  })

  it('clamps long course pack titles and omits robots-disallowed /api/ URLs from JSON-LD', () => {
    const seo = buildCourseDetailSeo({
      siteUrl: 'https://phddz.org',
      language: 'en',
      canonicalPath: '/courses/pack-constantine',
      pack: LONG_COURSE_PACK
    })
    expect(seo.title.length).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH)
    expect(seo.title).toContain('S5')
    expect(seo.title.endsWith('| PhDDZ')).toBe(true)
    expect(seo.jsonLd).toBeDefined()

    const serialized = serializeJsonLd(seo.jsonLd ?? {})
    expect(serialized).not.toContain('/api/')
    expect(serialized).not.toContain('</script>')
    expect(serialized).toContain('\\u003cscript\\u003e')
  })

  it.each([
    { page: 1, query: '', canonicalPath: '/exams', prevPath: undefined, nextPath: '/exams?page=2' },
    {
      page: 2,
      query: 'page=2',
      canonicalPath: '/exams?page=2',
      prevPath: '/exams',
      nextPath: '/exams?page=3'
    }
  ])(
    'indexes page $page with canonical and adjacent URLs',
    ({ page, query, canonicalPath, prevPath, nextPath }) => {
      const seo = buildPaginationSeo({
        basePath: '/exams',
        searchParams: new URLSearchParams(query),
        hasActiveFilters: false,
        pagination: {
          page,
          pageSize: 12,
          totalItems: 30,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: page > 1
        }
      })
      expect(seo).toEqual({ robots: 'index', canonicalPath, prevPath, nextPath, pageNumber: page })
    }
  )
  it('excludes filtered results from indexing', () => {
    const filtered = buildPaginationSeo({
      basePath: '/exams',
      searchParams: new URLSearchParams('language=FR&page=2'),
      hasActiveFilters: true,
      pagination: {
        page: 2,
        pageSize: 12,
        totalItems: 20,
        totalPages: 2,
        hasNextPage: false,
        hasPreviousPage: true
      }
    })
    expect(filtered).toEqual({
      robots: 'noindex-follow',
      canonicalPath: '/exams',
      pageNumber: 2
    })
  })
  it('canonicalizes requests beyond the last page', () => {
    const outOfRange = buildPaginationSeo({
      basePath: '/exams',
      searchParams: new URLSearchParams('page=99'),
      hasActiveFilters: false,
      pagination: {
        page: 3,
        pageSize: 12,
        totalItems: 30,
        totalPages: 3,
        hasNextPage: false,
        hasPreviousPage: true
      }
    })
    expect(outOfRange.robots).toBe('noindex-follow')
    expect(outOfRange.canonicalPath).toBe('/exams')
  })
  it('preserves the brand within the title limit', () => {
    const longTitle = formatSeoTitle(
      'Very Long Doctoral Research Specialty Name That Would Otherwise Exceed SERP Limits'
    )
    expect(longTitle.length).toBeLessThanOrEqual(MAX_SEO_TITLE_LENGTH)
    expect(longTitle.endsWith('| PhDDZ')).toBe(true)
  })
  it('limits long descriptions', () => {
    const longDescription = formatSeoDescription('word '.repeat(60))
    expect(longDescription.length).toBeLessThanOrEqual(MAX_SEO_DESCRIPTION_LENGTH)
  })
  it('uses plain separators in localized archive and social metadata', () => {
    const examsPage2 = buildExamsArchiveSeo({
      siteUrl: 'https://phddz.org',
      language: 'en',
      canonicalPath: '/exams?page=2',
      pageNumber: 2,
      items: [],
      totalItems: 20,
      pageOffset: 12
    })
    const coursesPage2Ar = buildCoursesArchiveSeo({
      siteUrl: 'https://phddz.org',
      language: 'ar',
      canonicalPath: '/courses?page=2',
      pageNumber: 2,
      items: [],
      totalItems: 20,
      pageOffset: 12
    })
    const materialHub = buildMaterialHubSeo({
      siteUrl: 'https://phddz.org',
      language: 'en',
      canonicalPath: '/materials/machine-learning',
      hub: {
        material: {
          id: 'm1',
          name: 'Machine Learning',
          slug: 'machine-learning',
          examCount: 2,
          coursePackCount: 1,
          updatedAt: '2025-03-01T10:00:00.000Z'
        },
        exams: [],
        coursePacks: []
      }
    })

    for (const text of [
      examsPage2.title,
      coursesPage2Ar.title,
      materialHub.title,
      materialHub.alternateTitle,
      getOgImageMeta('https://phddz.org', 'en').alt,
      getOgImageMeta('https://phddz.org', 'ar').alt
    ]) {
      expect(text).not.toMatch(/[—–]/)
    }
    expect(materialHub.title).toBe('Machine Learning: PhD Exams & Courses | PhDDZ')
  })
})
