import type {
  DocumentLanguage,
  ExamCoefficient,
  PublicCategoryFacetDto,
  PublicExamFacetsDto
} from 'contracts'

import type { StoredExamPaperRecord } from '../../ports/IExamPaperRepository'

function incrementCategory(
  map: Map<string, PublicCategoryFacetDto>,
  id: string,
  name: string
): void {
  const existing = map.get(id)
  if (existing) {
    existing.count += 1
    return
  }
  map.set(id, { id, name, count: 1 })
}

function incrementValue<T>(map: Map<T, number>, key: T): void {
  map.set(key, (map.get(key) ?? 0) + 1)
}

function sortByName(items: PublicCategoryFacetDto[]): PublicCategoryFacetDto[] {
  return items.sort((left, right) => left.name.localeCompare(right.name))
}

function sortByCountThenName(items: PublicCategoryFacetDto[]): PublicCategoryFacetDto[] {
  return items.sort((left, right) =>
    right.count !== left.count ? right.count - left.count : left.name.localeCompare(right.name)
  )
}

export function buildPublicExamFacets(
  records: readonly StoredExamPaperRecord[]
): PublicExamFacetsDto {
  const universities = new Map<string, PublicCategoryFacetDto>()
  const specialties = new Map<string, PublicCategoryFacetDto>()
  const materials = new Map<string, PublicCategoryFacetDto>()
  const years = new Map<number, number>()
  const coeffs = new Map<ExamCoefficient, number>()
  const languages = new Map<DocumentLanguage, number>()

  for (const record of records) {
    incrementCategory(universities, record.universityId, record.universityName)
    incrementCategory(specialties, record.specialtyId, record.specialtyName)
    incrementValue(years, record.year)
    incrementValue(coeffs, record.coeff)
    incrementValue(languages, record.language)
    for (const material of record.materials) {
      incrementCategory(materials, material.id, material.name)
    }
  }

  return {
    totalPapers: records.length,
    universities: sortByName(Array.from(universities.values())),
    specialties: sortByName(Array.from(specialties.values())),
    materials: sortByCountThenName(Array.from(materials.values())),
    years: Array.from(years.entries())
      .map(([year, count]) => ({ year, count }))
      .sort((left, right) => right.year - left.year),
    coeffs: Array.from(coeffs.entries())
      .map(([coeff, count]) => ({ coeff, count }))
      .sort((left, right) => left.coeff - right.coeff),
    languages: Array.from(languages.entries())
      .map(([language, count]) => ({ language, count }))
      .sort((left, right) => left.language.localeCompare(right.language))
  }
}
