import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import {
  DrizzleCategoryRepository,
  DrizzleCoursePackRepository,
  DrizzleExamPaperRepository,
  DrizzleSubmissionRepository
} from '../../src/infrastructure/repositories'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

async function seedTaxonomy(pg: TestPostgresInstance, now: Date) {
  const categoryRepo = new DrizzleCategoryRepository(pg.db)
  await categoryRepo.create('universities', {
    id: 'u1',
    name: 'USTHB',
    normalizedName: 'usthb',
    now
  })
  await categoryRepo.create('universities', {
    id: 'u2',
    name: 'ESI Algiers',
    normalizedName: 'esi algiers',
    now
  })
  await categoryRepo.create('specialties', { id: 's1', name: 'AI', normalizedName: 'ai', now })
  await categoryRepo.create('materials', {
    id: 'm1',
    name: 'Algorithms',
    normalizedName: 'algorithms',
    now
  })
  await categoryRepo.create('materials', {
    id: 'm2',
    name: 'Databases',
    normalizedName: 'databases',
    now
  })
}

describe('SQL pagination, EXISTS filtering, and facet queries (PGlite integration)', () => {
  let pg: TestPostgresInstance

  beforeAll(async () => {
    pg = await createTestPostgres()
  })

  beforeEach(async () => {
    await pg.reset()
  })

  afterAll(async () => {
    await pg.close()
  })

  it('paginates exams, filters multi-material via SQL EXISTS, and aggregates facets in SQL', async () => {
    const now = new Date('2026-01-10T00:00:00Z')
    await seedTaxonomy(pg, now)
    const examRepo = new DrizzleExamPaperRepository(pg.db)

    await examRepo.create({
      id: 'e1',
      universityId: 'u1',
      specialtyId: 's1',
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: ['m1', 'm2'],
      storageKey: 'exam_e1.pdf',
      fileSizeBytes: 1000,
      now: new Date('2026-01-10T01:00:00Z')
    })
    await examRepo.create({
      id: 'e2',
      universityId: 'u2',
      specialtyId: 's1',
      year: 2024,
      coeff: 1,
      language: 'EN',
      materialIds: ['m1'],
      storageKey: 'exam_e2.pdf',
      fileSizeBytes: 1000,
      now: new Date('2026-01-10T02:00:00Z')
    })
    await examRepo.create({
      id: 'e3',
      universityId: 'u1',
      specialtyId: 's1',
      year: 2023,
      coeff: 3,
      language: 'FR',
      materialIds: ['m2'],
      storageKey: 'exam_e3.pdf',
      fileSizeBytes: 1000,
      now: new Date('2026-01-10T03:00:00Z')
    })

    const page1 = await examRepo.listPage({ page: 1, pageSize: 2 })
    expect(page1.items.map((item) => item.id)).toEqual(['e1', 'e2'])
    expect(page1.pagination.totalItems).toBe(3)
    expect(page1.pagination.totalPages).toBe(2)

    const multiMaterial = await examRepo.listPage({ materialIds: ['m1', 'm2'] })
    expect(multiMaterial.items.map((item) => item.id)).toEqual(['e1'])

    const summary = await examRepo.getAdminSummary()
    expect(summary).toEqual({ totalCount: 3, availableYears: [2025, 2024, 2023] })

    const facets = await examRepo.getPublicFacets()
    expect(facets.totalPapers).toBe(3)
    expect(facets.universities.map((u) => [u.id, u.count])).toEqual([
      ['u2', 1],
      ['u1', 2]
    ])
    expect(facets.materials.map((m) => [m.id, m.count])).toEqual([
      ['m1', 2],
      ['m2', 2]
    ])
    expect(facets.years.map((y) => y.year)).toEqual([2025, 2024, 2023])
  })

  async function seedCoursePacks(courseRepo: DrizzleCoursePackRepository, now: Date) {
    await courseRepo.create({
      id: 'p1',
      universityId: 'u1',
      materialId: 'm1',
      semester: 'S5',
      academicYear: '2024/2025',
      language: 'FR',
      track: 'LMD',
      now
    })
    await courseRepo.create({
      id: 'p2',
      universityId: 'u2',
      materialId: 'm2',
      semester: 'S6',
      academicYear: '2023/2024',
      language: 'EN',
      track: 'Ing',
      now
    })
  }

  it('pushes nonEmptyOnly and requiredCategories into SQL EXISTS for course packs and aggregates facets', async () => {
    const now = new Date('2026-01-10T00:00:00Z')
    await seedTaxonomy(pg, now)
    const courseRepo = new DrizzleCoursePackRepository(pg.db)

    await seedCoursePacks(courseRepo, now)
    await courseRepo.addSheets('p1', [
      {
        id: 'sh1',
        coursePackId: 'p1',
        category: 'cours',
        title: 'Lecture 1',
        displayOrder: 0,
        storageKey: 'sh1.pdf',
        fileSizeBytes: 500,
        now
      },
      {
        id: 'sh2',
        coursePackId: 'p1',
        category: 'td',
        title: 'TD 1',
        displayOrder: 0,
        storageKey: 'sh2.pdf',
        fileSizeBytes: 500,
        now
      }
    ])

    const nonEmpty = await courseRepo.listPage({}, { nonEmptyOnly: true })
    expect(nonEmpty.items.map((pack) => pack.id)).toEqual(['p1'])

    const coursAndTd = await courseRepo.listPage(
      { requiredCategories: ['cours', 'td'] },
      { nonEmptyOnly: true }
    )
    expect(coursAndTd.items.map((pack) => pack.id)).toEqual(['p1'])

    const requiresTp = await courseRepo.listPage(
      { requiredCategories: ['cours', 'tp'] },
      { nonEmptyOnly: true }
    )
    expect(requiresTp.items).toHaveLength(0)

    const summary = await courseRepo.getAdminSummary()
    expect(summary).toEqual({
      totalCount: 2,
      availableAcademicYears: ['2024/2025', '2023/2024']
    })

    const facets = await courseRepo.getPublicFacets()
    expect(facets.totalPacks).toBe(1)
    expect(facets.semesters.map((s) => s.semester)).toEqual(['S5'])
    expect(facets.universities.map((u) => [u.id, u.count])).toEqual([['u1', 1]])
  })

  it('paginates submissions in SQL and aggregates per-status counts via GROUP BY', async () => {
    const submissionRepo = new DrizzleSubmissionRepository(pg.db)
    await submissionRepo.create({
      id: 'sub1',
      contributorName: 'Amina',
      note: 'First submission',
      files: [],
      now: new Date('2026-01-10T01:00:00Z')
    })
    await submissionRepo.create({
      id: 'sub2',
      contributorName: 'Karim',
      note: 'Second submission',
      files: [],
      now: new Date('2026-01-10T02:00:00Z')
    })
    await submissionRepo.updateTriage({
      id: 'sub1',
      status: 'reviewed',
      now: new Date('2026-01-10T03:00:00Z')
    })

    const result = await submissionRepo.listPage({ page: 1, pageSize: 1 })
    expect(result.items.map((item) => item.id)).toEqual(['sub2'])
    expect(result.pagination.totalItems).toBe(2)
    expect(result.counts).toEqual({
      all: 2,
      new: 1,
      reviewed: 1,
      done: 0,
      archived: 0
    })

    const reviewedOnly = await submissionRepo.listPage({ status: 'reviewed' })
    expect(reviewedOnly.items.map((item) => item.id)).toEqual(['sub1'])
    expect(reviewedOnly.counts.all).toBe(2)
  })
})
