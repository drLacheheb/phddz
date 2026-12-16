import type { PublicExamFacetsDto } from 'contracts'
import { asc, count, desc, eq } from 'drizzle-orm'

import type { ExamAdminSummary } from '../../application/ports/IExamPaperRepository'
import type { AppDatabase } from '../db'
import { examPaperMaterials, examPapers, materials, specialties, universities } from '../db/schema'
import { toCoeff, toLanguage } from './examPaperRepositoryHelpers'

export async function queryExamAdminSummary(database: AppDatabase): Promise<ExamAdminSummary> {
  const [totalRows, yearRows] = await Promise.all([
    database.select({ total: count() }).from(examPapers),
    database
      .selectDistinct({ year: examPapers.year })
      .from(examPapers)
      .orderBy(desc(examPapers.year))
  ])

  return {
    totalCount: totalRows[0]?.total ?? 0,
    availableYears: yearRows.map((row) => row.year)
  }
}

async function queryExamCategoryFacets(database: AppDatabase) {
  const [universitiesList, specialtiesList, materialsList] = await Promise.all([
    database
      .select({ id: universities.id, name: universities.name, count: count() })
      .from(examPapers)
      .innerJoin(universities, eq(examPapers.universityId, universities.id))
      .groupBy(universities.id, universities.name)
      .orderBy(asc(universities.name)),
    database
      .select({ id: specialties.id, name: specialties.name, count: count() })
      .from(examPapers)
      .innerJoin(specialties, eq(examPapers.specialtyId, specialties.id))
      .groupBy(specialties.id, specialties.name)
      .orderBy(asc(specialties.name)),
    database
      .select({ id: materials.id, name: materials.name, count: count() })
      .from(examPaperMaterials)
      .innerJoin(materials, eq(examPaperMaterials.materialId, materials.id))
      .groupBy(materials.id, materials.name)
  ])

  return {
    universities: universitiesList,
    specialties: specialtiesList,
    materials: [...materialsList].sort((left, right) =>
      right.count !== left.count ? right.count - left.count : left.name.localeCompare(right.name)
    )
  }
}

async function queryExamAttributeFacets(database: AppDatabase) {
  const [totalRows, years, coeffs, languages] = await Promise.all([
    database.select({ total: count() }).from(examPapers),
    database
      .select({ year: examPapers.year, count: count() })
      .from(examPapers)
      .groupBy(examPapers.year)
      .orderBy(desc(examPapers.year)),
    database
      .select({ coeff: examPapers.coeff, count: count() })
      .from(examPapers)
      .groupBy(examPapers.coeff)
      .orderBy(asc(examPapers.coeff)),
    database
      .select({ language: examPapers.language, count: count() })
      .from(examPapers)
      .groupBy(examPapers.language)
      .orderBy(asc(examPapers.language))
  ])

  return {
    totalPapers: totalRows[0]?.total ?? 0,
    years,
    coeffs: coeffs.map((row) => ({ coeff: toCoeff(row.coeff), count: row.count })),
    languages: languages.map((row) => ({ language: toLanguage(row.language), count: row.count }))
  }
}

export async function queryExamPublicFacets(database: AppDatabase): Promise<PublicExamFacetsDto> {
  const [categories, attributes] = await Promise.all([
    queryExamCategoryFacets(database),
    queryExamAttributeFacets(database)
  ])
  return { ...attributes, ...categories }
}
