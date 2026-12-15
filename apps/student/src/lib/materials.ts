import type { MaterialDirectoryScope, PublicMaterialSummaryDto } from 'contracts'

export interface PublicMaterialFilters {
  query: string
  only: '' | MaterialDirectoryScope
  page: number
}

export const EMPTY_MATERIAL_FILTERS: PublicMaterialFilters = {
  query: '',
  only: '',
  page: 1
}

function parsePageParam(value: string | null): number {
  if (!value) {
    return 1
  }
  const parsed = Number(value.trim())
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1
}

function parseScopeParam(value: string | null): '' | MaterialDirectoryScope {
  return value === 'exams' || value === 'courses' ? value : ''
}

export function parseMaterialFiltersFromSearchParams(
  params: URLSearchParams
): PublicMaterialFilters {
  return {
    query: params.get('query')?.trim() ?? '',
    only: parseScopeParam(params.get('only')),
    page: parsePageParam(params.get('page'))
  }
}

export function buildMaterialSearchParams(filters: PublicMaterialFilters): URLSearchParams {
  const params = new URLSearchParams()
  const trimmedQuery = filters.query.trim()
  if (trimmedQuery) {
    params.set('query', trimmedQuery)
  }
  if (filters.only) {
    params.set('only', filters.only)
  }
  if (filters.page > 1) {
    params.set('page', String(filters.page))
  }
  return params
}

export function hasActiveMaterialFilters(filters: PublicMaterialFilters): boolean {
  return filters.query.trim().length > 0 || filters.only !== ''
}

/** Filters the already loaded directory instantly on the client (no network round trip). */
export function filterMaterials(
  items: PublicMaterialSummaryDto[],
  filters: PublicMaterialFilters
): PublicMaterialSummaryDto[] {
  const query = filters.query.trim().toLowerCase()
  return items.filter((material) => {
    if (query && !material.name.toLowerCase().includes(query)) {
      return false
    }
    if (filters.only === 'exams') {
      return material.examCount > 0
    }
    if (filters.only === 'courses') {
      return material.coursePackCount > 0
    }
    return true
  })
}

export function getExamsFilteredByMaterialUrl(materialId: string): string {
  return `/exams?materialId=${encodeURIComponent(materialId)}`
}

export function getCoursesFilteredByMaterialUrl(materialId: string): string {
  return `/courses?materialId=${encodeURIComponent(materialId)}`
}
