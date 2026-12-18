import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { DomainError } from '../../src/domain'
import {
  DrizzleAdminSetupRepository,
  DrizzleCategoryRepository,
  DrizzleExamPaperRepository
} from '../../src/infrastructure/repositories'
import { createTestPostgres, type TestPostgresInstance } from './createTestDatabase'

describe('PostgreSQL repositories (PGlite integration)', () => {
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

  it('maps PostgreSQL unique violations (23505) to conflict errors on duplicate inserts', async () => {
    const repo = new DrizzleCategoryRepository(pg.db)
    const now = new Date('2026-01-10T00:00:00Z')
    await repo.create('universities', { id: 'u1', name: 'USTHB', normalizedName: 'usthb', now })

    await expect(
      repo.create('universities', { id: 'u2', name: 'USTHB', normalizedName: 'usthb', now })
    ).rejects.toThrow(DomainError)
  })

  it('computes linked paper counts across joined exam tables and enforces foreign key protection', async () => {
    const categoryRepo = new DrizzleCategoryRepository(pg.db)
    const examRepo = new DrizzleExamPaperRepository(pg.db)
    const now = new Date('2026-01-10T00:00:00Z')

    await categoryRepo.create('universities', {
      id: 'u1',
      name: 'USTHB',
      normalizedName: 'usthb',
      now
    })
    await categoryRepo.create('specialties', {
      id: 's1',
      name: 'Artificial Intelligence',
      normalizedName: 'artificial intelligence',
      now
    })
    await categoryRepo.create('materials', {
      id: 'm1',
      name: 'Machine Learning',
      normalizedName: 'machine learning',
      now
    })
    await examRepo.create({
      id: 'e1',
      universityId: 'u1',
      specialtyId: 's1',
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: ['m1'],
      storageKey: 'exam_e1.pdf',
      fileSizeBytes: 1024,
      now
    })

    const catalog = await categoryRepo.listCatalog()

    expect(catalog.universities[0]?.linkedPapersCount).toBe(1)
    expect(catalog.specialties[0]?.linkedPapersCount).toBe(1)
    expect(catalog.materials[0]?.linkedPapersCount).toBe(1)
    await expect(categoryRepo.delete('universities', 'u1')).rejects.toThrow()
  })

  async function seedExamCategories(now: Date) {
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
    await categoryRepo.create('specialties', {
      id: 's1',
      name: 'Data Science',
      normalizedName: 'data science',
      now
    })
    await categoryRepo.create('materials', {
      id: 'm1',
      name: 'Databases',
      normalizedName: 'databases',
      now
    })
  }

  it('filters stored exam papers by university, year, coeff, material, and free text query', async () => {
    const examRepo = new DrizzleExamPaperRepository(pg.db)
    const now = new Date('2026-01-10T00:00:00Z')

    await seedExamCategories(now)
    await examRepo.create({
      id: 'e1',
      universityId: 'u1',
      specialtyId: 's1',
      year: 2025,
      coeff: 3,
      language: 'FR',
      materialIds: ['m1'],
      storageKey: 'exam_e1.pdf',
      fileSizeBytes: 512,
      now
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
      fileSizeBytes: 512,
      now
    })

    const filtered = await examRepo.list({
      universityId: 'u1',
      year: 2025,
      coeff: 3,
      materialId: 'm1',
      query: 'databases'
    })

    expect(filtered.map((paper) => paper.id)).toEqual(['e1'])
  })

  it('serializes concurrent initial admin setup attempts so only one succeeds', async () => {
    const setupRepo = new DrizzleAdminSetupRepository(pg.db)
    const now = new Date('2026-01-10T00:00:00Z')

    const [first, second] = await Promise.all([
      setupRepo.createInitialAdminIfEmpty({
        userId: 'admin-1',
        accountId: 'acc-1',
        name: 'First Admin',
        email: 'first@phddz.org',
        passwordHash: 'hash-1',
        now
      }),
      setupRepo.createInitialAdminIfEmpty({
        userId: 'admin-2',
        accountId: 'acc-2',
        name: 'Second Admin',
        email: 'second@phddz.org',
        passwordHash: 'hash-2',
        now
      })
    ])

    const succeeded = [first, second].filter((result) => result !== null)
    expect(succeeded).toHaveLength(1)
    expect(await setupRepo.hasAnyUser()).toBe(true)
  })
})
