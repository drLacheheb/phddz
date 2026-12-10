import {
  COURSE_SHEET_CATEGORIES,
  type CourseSheetCategory,
  type DocumentLanguage,
  type PublicCategoryFacetDto,
  type PublicCoursePackFacetsDto,
  SEMESTER_CODES,
  type SemesterCode
} from 'contracts'

import type { StoredCoursePackRecord } from '../../ports/ICoursePackRepository'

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

function semesterOrder(code: SemesterCode): number {
  return SEMESTER_CODES.indexOf(code)
}

function categoryOrder(category: CourseSheetCategory): number {
  return COURSE_SHEET_CATEGORIES.indexOf(category)
}

export function buildPublicCourseFacets(
  records: readonly StoredCoursePackRecord[]
): PublicCoursePackFacetsDto {
  const universities = new Map<string, PublicCategoryFacetDto>()
  const materials = new Map<string, PublicCategoryFacetDto>()
  const academicYears = new Map<string, number>()
  const semesters = new Map<SemesterCode, number>()
  const languages = new Map<DocumentLanguage, number>()
  const categories = new Map<CourseSheetCategory, number>()

  for (const record of records) {
    incrementCategory(universities, record.universityId, record.universityName)
    incrementCategory(materials, record.materialId, record.materialName)
    incrementValue(academicYears, record.academicYear)
    incrementValue(semesters, record.semester)
    incrementValue(languages, record.language)
    for (const category of COURSE_SHEET_CATEGORIES) {
      if (record.counts[category] > 0) {
        incrementValue(categories, category)
      }
    }
  }

  return {
    totalPacks: records.length,
    universities: sortByName(Array.from(universities.values())),
    materials: sortByName(Array.from(materials.values())),
    academicYears: Array.from(academicYears.entries())
      .map(([academicYear, count]) => ({ academicYear, count }))
      .sort((left, right) => right.academicYear.localeCompare(left.academicYear)),
    semesters: Array.from(semesters.entries())
      .map(([semester, count]) => ({ semester, count }))
      .sort((left, right) => semesterOrder(left.semester) - semesterOrder(right.semester)),
    languages: Array.from(languages.entries())
      .map(([language, count]) => ({ language, count }))
      .sort((left, right) => left.language.localeCompare(right.language)),
    categories: Array.from(categories.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((left, right) => categoryOrder(left.category) - categoryOrder(right.category))
  }
}
