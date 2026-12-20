import type { MaterialDirectoryScope, PublicMaterialSummaryDto } from 'contracts/client'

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
