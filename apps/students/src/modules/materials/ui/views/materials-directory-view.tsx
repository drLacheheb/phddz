import { useSuspenseQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { paginateItems } from 'contracts/client'
import { useTranslation } from 'react-i18next'
import { MATERIAL_GRID_PAGE_SIZES, useResponsivePageSize } from 'ui'

import {
  DEFAULT_MATERIALS_SEARCH,
  stringifySearchParams,
  stripDefaultSearchValues
} from '@/lib/route-search'
import {
  EMPTY_MATERIAL_FILTERS,
  filterMaterials,
  hasActiveMaterialFilters,
  type PublicMaterialFilters
} from '@/modules/materials/lib/materials'
import { materialsListQueryOptions } from '@/modules/materials/lib/materials-queries'
import { useClampPage } from '@/modules/shell/hooks/use-clamp-page'
import { useDebouncedSearch } from '@/modules/shell/hooks/use-debounced-search'
import ArchivePagination from '@/modules/shell/ui/components/archive-pagination'

import MaterialCardGrid from '../components/material-card-grid'
import MaterialDirectoryFilterBar from '../components/material-directory-filter-bar'

const rootRouteApi = getRouteApi('__root__')
const materialsRouteApi = getRouteApi('/materials/')

function buildMaterialsUrl(filters: PublicMaterialFilters): string {
  const query = stringifySearchParams(stripDefaultSearchValues(filters, DEFAULT_MATERIALS_SEARCH))
  return query ? `/materials${query}` : '/materials'
}

export default function MaterialsDirectoryView() {
  const { t } = useTranslation()
  const { initialViewportTier } = rootRouteApi.useRouteContext()
  const filters = materialsRouteApi.useSearch()
  const navigate = materialsRouteApi.useNavigate()
  const pageSize = useResponsivePageSize(MATERIAL_GRID_PAGE_SIZES, initialViewportTier)

  function updateFilters(
    updater: (current: PublicMaterialFilters) => PublicMaterialFilters,
    replace = true
  ): void {
    void navigate({
      search: (prev) => updater(prev),
      replace
    })
  }

  const debounced = useDebouncedSearch(filters.query, 150, (nextQuery) => {
    updateFilters((current) => ({ ...current, query: nextQuery, page: 1 }), true)
  })

  const { data } = useSuspenseQuery(materialsListQueryOptions())

  const effectiveFilters: PublicMaterialFilters = {
    ...filters,
    query: debounced.trimmedValue
  }
  const visibleItems = filterMaterials(data.items, effectiveFilters)
  const pageSlice = paginateItems(visibleItems, {
    page: filters.page,
    pageSize
  })

  useClampPage({
    resolvedPage: pageSlice.pagination.page,
    currentPage: filters.page,
    isReady: true,
    onClamp: (nextPage) => {
      updateFilters((current) => ({ ...current, page: nextPage }), true)
    }
  })

  const hasActive = hasActiveMaterialFilters(effectiveFilters)
  const total = data.totalMaterials
  const shown = visibleItems.length
  const countLabel =
    shown === total
      ? t('materials.materialCount', { count: total })
      : t('materials.materialCountFiltered', { shown, count: total })

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <section aria-labelledby="materials-title" className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 id="materials-title" className="text-xl font-semibold tracking-tight">
            {t('materials.title')}
          </h1>
          <span className="text-xs text-muted-foreground tabular-nums">{countLabel}</span>
        </div>
        <p className="text-sm text-muted-foreground max-w-prose text-pretty">
          {t('materials.subtitle')}
        </p>
      </section>

      <MaterialDirectoryFilterBar
        filters={filters}
        queryValue={debounced.value}
        onQueryChange={debounced.handleChange}
        onChange={(patch) => {
          updateFilters((current) => ({ ...current, ...patch, page: 1 }), true)
        }}
        onReset={() => {
          debounced.resetDraft()
          updateFilters(() => EMPTY_MATERIAL_FILTERS, true)
        }}
      />

      <MaterialCardGrid
        items={pageSlice.items}
        hasActiveFilters={hasActive}
        onResetFilters={() => {
          debounced.resetDraft()
          updateFilters(() => EMPTY_MATERIAL_FILTERS, true)
        }}
      />

      <ArchivePagination
        pagination={pageSlice.pagination}
        getPageHref={(targetPage) => buildMaterialsUrl({ ...filters, page: targetPage })}
        onPageChange={(nextPage) => {
          updateFilters((current) => ({ ...current, page: nextPage }), false)
        }}
      />
    </div>
  )
}
