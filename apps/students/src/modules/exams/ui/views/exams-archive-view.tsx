import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import {
  createEmptyPagination,
  type ExamPaperDto,
  type PublicExamFacetsDto,
  type PublicExamListResponseDto
} from 'contracts/client'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ARCHIVE_LIST_PAGE_SIZES, useResponsivePageSize } from 'ui'

import { examsSearchToFilters, filtersToExamsSearch } from '@/lib/route-search'
import {
  buildArchiveSearchParams,
  EMPTY_ARCHIVE_FILTERS,
  hasActiveArchiveFilters,
  type PublicArchiveFilters
} from '@/modules/exams/lib/exams'
import { examsListQueryOptions } from '@/modules/exams/lib/exams-queries'
import { useClampPage } from '@/modules/shell/hooks/use-clamp-page'
import { useDebouncedSearch } from '@/modules/shell/hooks/use-debounced-search'
import { buildExamPreviewDocument } from '@/modules/shell/lib/pdf-preview'
import ArchivePagination from '@/modules/shell/ui/components/archive-pagination'
import PdfPreviewModal from '@/modules/shell/ui/components/pdf-preview-modal'

import ArchiveFilterBar from '../components/archive-filter-bar'
import ExamPaperList from '../components/exam-paper-list'

const rootRouteApi = getRouteApi('__root__')
const examsRouteApi = getRouteApi('/exams/')

const EMPTY_FACETS: PublicExamFacetsDto = {
  totalPapers: 0,
  universities: [],
  specialties: [],
  materials: [],
  years: [],
  coeffs: [],
  languages: []
}

const EMPTY_LIST: PublicExamListResponseDto = {
  items: [],
  facets: EMPTY_FACETS,
  pagination: createEmptyPagination()
}

function toggleListItem(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id]
}

function buildArchiveUrl(filters: PublicArchiveFilters): string {
  const params = buildArchiveSearchParams(filters)
  return params.size > 0 ? `/exams?${params.toString()}` : '/exams'
}

export default function ExamsArchiveView() {
  const { t } = useTranslation()
  const [previewExam, setPreviewExam] = useState<ExamPaperDto | null>(null)
  const { initialViewportTier } = rootRouteApi.useRouteContext()
  const search = examsRouteApi.useSearch()
  const navigate = examsRouteApi.useNavigate()
  const filters = examsSearchToFilters(search)
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES, initialViewportTier)

  function updateFilters(
    updater: (current: PublicArchiveFilters) => PublicArchiveFilters,
    replace = true
  ): void {
    void navigate({
      search: (prev) => filtersToExamsSearch(updater(examsSearchToFilters(prev))),
      replace
    })
  }

  const debounced = useDebouncedSearch(filters.query, 220, (nextQuery) => {
    updateFilters((current) => ({ ...current, query: nextQuery, page: 1 }), true)
  })

  const query = useQuery({
    ...examsListQueryOptions(filters, pageSize),
    placeholderData: keepPreviousData
  })

  useClampPage({
    resolvedPage: query.data?.pagination.page,
    currentPage: filters.page,
    isReady: !query.isFetching && !query.isPlaceholderData,
    onClamp: (nextPage) => {
      updateFilters((current) => ({ ...current, page: nextPage }), true)
    }
  })

  const data = query.data ?? EMPTY_LIST
  const isLoading = query.isPending && !query.data
  const hasError = query.isError && !query.data
  const hasActive = hasActiveArchiveFilters(filters)
  const shown = data.pagination.totalItems
  const total = data.facets.totalPapers
  const countLabel =
    shown === total
      ? t('archive.paperCount', { count: total })
      : t('archive.paperCountFiltered', { shown, count: total })

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <section aria-labelledby="archive-title" className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 id="archive-title" className="text-xl font-semibold tracking-tight">
            {t('archive.title')}
          </h1>
          <span className="text-xs text-muted-foreground tabular-nums">{countLabel}</span>
        </div>
        <p className="text-sm text-muted-foreground max-w-prose text-pretty">
          {t('archive.subtitle')}
        </p>
      </section>

      <ArchiveFilterBar
        filters={filters}
        queryValue={debounced.value}
        facets={data.facets}
        resultsCountLabel={countLabel}
        onQueryChange={debounced.handleChange}
        onChange={(patch) => {
          updateFilters((current) => ({ ...current, ...patch, page: 1 }), true)
        }}
        onToggleMaterial={(materialId) => {
          updateFilters(
            (current) => ({
              ...current,
              materialIds: toggleListItem(current.materialIds, materialId),
              page: 1
            }),
            true
          )
        }}
        onReset={() => {
          debounced.resetDraft()
          updateFilters(() => EMPTY_ARCHIVE_FILTERS, true)
        }}
      />

      <ExamPaperList
        items={data.items}
        selectedMaterialIds={filters.materialIds}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onResetFilters={() => {
          debounced.resetDraft()
          updateFilters(() => EMPTY_ARCHIVE_FILTERS, true)
        }}
        onRetry={() => {
          void query.refetch()
        }}
        onPreview={setPreviewExam}
      />

      {!isLoading && !hasError && (
        <ArchivePagination
          pagination={data.pagination}
          getPageHref={(targetPage) => buildArchiveUrl({ ...filters, page: targetPage })}
          onPageChange={(nextPage) => {
            updateFilters((current) => ({ ...current, page: nextPage }), false)
          }}
        />
      )}

      <PdfPreviewModal
        document={previewExam ? buildExamPreviewDocument(previewExam, t) : null}
        onClose={() => {
          setPreviewExam(null)
        }}
      />
    </div>
  )
}
