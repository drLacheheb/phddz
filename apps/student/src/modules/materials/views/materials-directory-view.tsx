import { paginateItems, type PublicMaterialListResponseDto } from 'contracts'
import type { LanguageCode } from 'i18n'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MATERIAL_GRID_PAGE_SIZES, useResponsivePageSize, type ViewportTier } from 'ui'

import ArchivePagination from '@/components/archive-pagination'
import StudentIsland from '@/components/student-island'
import { fetchPublicMaterialsClient } from '@/lib/api'
import {
  buildMaterialSearchParams,
  EMPTY_MATERIAL_FILTERS,
  filterMaterials,
  hasActiveMaterialFilters,
  parseMaterialFiltersFromSearchParams,
  type PublicMaterialFilters
} from '@/lib/materials'

import MaterialCardGrid from '../components/material-card-grid'
import MaterialDirectoryFilterBar from '../components/material-directory-filter-bar'

function buildMaterialsUrl(filters: PublicMaterialFilters): string {
  const params = buildMaterialSearchParams(filters)
  return params.size > 0 ? `/materials?${params.toString()}` : '/materials'
}

interface MaterialsDirectoryViewProps {
  initialData: PublicMaterialListResponseDto | null
  initialFilters: PublicMaterialFilters
  initialLanguage?: LanguageCode | undefined
  initialViewportTier?: ViewportTier | undefined
}

function MaterialsDirectoryContent({
  initialData,
  initialFilters,
  initialViewportTier
}: Omit<MaterialsDirectoryViewProps, 'initialLanguage'>) {
  const { t } = useTranslation()
  const pageSize = useResponsivePageSize(MATERIAL_GRID_PAGE_SIZES, initialViewportTier)
  const [filters, setFilters] = useState<PublicMaterialFilters>(initialFilters)
  const [data, setData] = useState<PublicMaterialListResponseDto>(
    initialData ?? { items: [], totalMaterials: 0 }
  )
  const [isLoading, setIsLoading] = useState(initialData === null)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const needsInitialLoad = useRef(initialData === null)

  useEffect(() => {
    function handlePopState(): void {
      setFilters(parseMaterialFiltersFromSearchParams(new URLSearchParams(window.location.search)))
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const visibleItems = filterMaterials(data.items, filters)
  const pageSlice = paginateItems(visibleItems, {
    page: filters.page,
    pageSize
  })
  const effectiveUrl = buildMaterialsUrl(
    !isLoading && pageSlice.pagination.page !== filters.page
      ? { ...filters, page: pageSlice.pagination.page }
      : filters
  )

  useEffect(() => {
    if (`${window.location.pathname}${window.location.search}` !== effectiveUrl) {
      window.history.replaceState(window.history.state, '', effectiveUrl)
    }
  }, [effectiveUrl])

  useEffect(() => {
    if (!needsInitialLoad.current && reloadNonce === 0) {
      return
    }
    needsInitialLoad.current = false
    const controller = new AbortController()
    setIsLoading(true)
    setHasError(false)

    fetchPublicMaterialsClient(controller.signal)
      .then((nextData) => {
        setData(nextData)
        setIsLoading(false)
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }
        setHasError(true)
        setIsLoading(false)
      })

    return () => {
      controller.abort()
    }
  }, [reloadNonce])

  const hasActive = hasActiveMaterialFilters(filters)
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
        onChange={(next) => {
          setFilters({ ...next, page: 1 })
        }}
      />

      <MaterialCardGrid
        items={pageSlice.items}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onResetFilters={() => {
          setFilters(EMPTY_MATERIAL_FILTERS)
        }}
        onRetry={() => {
          setReloadNonce((current) => current + 1)
        }}
      />

      {!isLoading && !hasError && (
        <ArchivePagination
          pagination={pageSlice.pagination}
          getPageHref={(targetPage) => buildMaterialsUrl({ ...filters, page: targetPage })}
          onPageChange={(nextPage) => {
            setFilters((current) => ({ ...current, page: nextPage }))
          }}
        />
      )}
    </div>
  )
}

export default function MaterialsDirectoryView({
  initialData,
  initialFilters,
  initialLanguage,
  initialViewportTier
}: MaterialsDirectoryViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <MaterialsDirectoryContent
        initialData={initialData}
        initialFilters={initialFilters}
        initialViewportTier={initialViewportTier}
      />
    </StudentIsland>
  )
}
