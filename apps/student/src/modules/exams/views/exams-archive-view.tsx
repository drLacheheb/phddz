import {
  createEmptyPagination,
  type ExamPaperDto,
  type PublicExamFacetsDto,
  type PublicExamListResponseDto
} from 'contracts'
import type { LanguageCode } from 'i18n'
import {
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'
import { ARCHIVE_LIST_PAGE_SIZES, useResponsivePageSize, type ViewportTier } from 'ui'

import ArchivePagination from '@/components/archive-pagination'
import PdfPreviewModal from '@/components/pdf-preview-modal'
import StudentIsland from '@/components/student-island'
import { fetchPublicExamsClient } from '@/lib/api'
import {
  buildArchiveSearchParams,
  EMPTY_ARCHIVE_FILTERS,
  hasActiveArchiveFilters,
  parseArchiveFiltersFromSearchParams,
  type PublicArchiveFilters
} from '@/lib/exams'
import { buildExamPreviewDocument } from '@/lib/pdf-preview'

import ArchiveFilterBar from '../components/archive-filter-bar'
import ExamPaperList from '../components/exam-paper-list'

const EMPTY_FACETS: PublicExamFacetsDto = {
  totalPapers: 0,
  universities: [],
  specialties: [],
  materials: [],
  years: [],
  coeffs: [],
  languages: []
}

function toggleListItem(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id]
}

function buildArchiveUrl(filters: PublicArchiveFilters): string {
  const params = buildArchiveSearchParams(filters)
  return params.size > 0 ? `/exams?${params.toString()}` : '/exams'
}

interface ExamsArchiveViewProps {
  initialData: PublicExamListResponseDto | null
  initialFilters: PublicArchiveFilters
  initialLanguage?: LanguageCode | undefined
  initialViewportTier?: ViewportTier | undefined
}

function buildExamRequestKey(url: string, pageSize: number, reloadNonce: number): string {
  return `${url}::${String(pageSize)}::${String(reloadNonce)}`
}

function syncArchiveHistory(nextUrl: string, mode: 'replace' | 'push'): void {
  if (`${window.location.pathname}${window.location.search}` === nextUrl) {
    return
  }
  if (mode === 'push') {
    window.history.pushState(window.history.state, '', nextUrl)
  } else {
    window.history.replaceState(window.history.state, '', nextUrl)
  }
}

function resolveArchiveSyncUrl(params: {
  filters: PublicArchiveFilters
  initialFilters: PublicArchiveFilters
  initialData: PublicExamListResponseDto | null
  pageSize: number
}): string {
  const { filters, initialFilters, initialData, pageSize } = params
  const ssrClampedInitial =
    initialData !== null &&
    initialData.pagination.pageSize === pageSize &&
    filters === initialFilters
  return buildArchiveUrl(
    ssrClampedInitial ? { ...filters, page: initialData.pagination.page } : filters
  )
}

function useArchivePopState(
  setFilters: Dispatch<SetStateAction<PublicArchiveFilters>>,
  historyMode: RefObject<'replace' | 'push'>
): void {
  useEffect(() => {
    function handlePopState(): void {
      const nextFilters = parseArchiveFiltersFromSearchParams(
        new URLSearchParams(window.location.search)
      )
      setFilters((current) => {
        if (buildArchiveUrl(current) === buildArchiveUrl(nextFilters)) {
          return current
        }
        historyMode.current = 'replace'
        return nextFilters
      })
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [historyMode, setFilters])
}

function useExamsArchiveState(
  initialData: PublicExamListResponseDto | null,
  initialFilters: PublicArchiveFilters,
  pageSize: number
) {
  const [filters, setFilters] = useState<PublicArchiveFilters>(() => initialFilters)
  const [data, setData] = useState<PublicExamListResponseDto>(
    initialData ?? { items: [], facets: EMPTY_FACETS, pagination: createEmptyPagination() }
  )
  const [isLoading, setIsLoading] = useState(initialData === null)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const lastFetchedKey = useRef<string | null>(
    initialData
      ? buildExamRequestKey(
          buildArchiveUrl({ ...initialFilters, page: initialData.pagination.page }),
          initialData.pagination.pageSize,
          0
        )
      : null
  )
  const prevQuery = useRef(initialFilters.query)
  const historyMode = useRef<'replace' | 'push'>('replace')

  useArchivePopState(setFilters, historyMode)

  useEffect(() => {
    const nextUrl = resolveArchiveSyncUrl({ filters, initialFilters, initialData, pageSize })
    syncArchiveHistory(nextUrl, historyMode.current)
    historyMode.current = 'replace'

    const requestKey = buildExamRequestKey(nextUrl, pageSize, reloadNonce)
    if (lastFetchedKey.current === requestKey) {
      return
    }

    const queryChanged = prevQuery.current !== filters.query
    prevQuery.current = filters.query
    const controller = new AbortController()
    const timer = window.setTimeout(
      () => {
        setIsLoading(true)
        setHasError(false)
        fetchPublicExamsClient(filters, controller.signal, pageSize)
          .then((nextData) => {
            const resolvedPage = nextData.pagination.page
            const clampedUrl = buildArchiveUrl({ ...filters, page: resolvedPage })
            lastFetchedKey.current = buildExamRequestKey(
              clampedUrl,
              nextData.pagination.pageSize,
              reloadNonce
            )
            setData(nextData)
            setIsLoading(false)
            if (resolvedPage !== filters.page) {
              historyMode.current = 'replace'
              setFilters((current) => ({ ...current, page: resolvedPage }))
            }
          })
          .catch((error: unknown) => {
            if (error instanceof DOMException && error.name === 'AbortError') {
              return
            }
            setHasError(true)
            setIsLoading(false)
          })
      },
      queryChanged ? 220 : 0
    )

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [filters, initialData, initialFilters, pageSize, reloadNonce])

  const updateFilters = (next: PublicArchiveFilters) => {
    historyMode.current = 'replace'
    setFilters({ ...next, page: 1 })
  }

  const toggleMaterial = (materialId: string) => {
    historyMode.current = 'replace'
    setFilters((current) => ({
      ...current,
      materialIds: toggleListItem(current.materialIds, materialId),
      page: 1
    }))
  }

  const setPage = (nextPage: number) => {
    historyMode.current = 'push'
    setFilters((current) => ({ ...current, page: nextPage }))
  }

  const resetFilters = () => {
    historyMode.current = 'replace'
    setFilters(EMPTY_ARCHIVE_FILTERS)
  }

  const retry = () => {
    setReloadNonce((current) => current + 1)
  }

  return {
    filters,
    data,
    isLoading,
    hasError,
    updateFilters,
    toggleMaterial,
    setPage,
    resetFilters,
    retry
  }
}

function ExamsArchiveContent({
  initialData,
  initialFilters,
  initialViewportTier
}: ExamsArchiveViewProps) {
  const { t } = useTranslation()
  const [previewExam, setPreviewExam] = useState<ExamPaperDto | null>(null)
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES, initialViewportTier)
  const {
    filters,
    data,
    isLoading,
    hasError,
    updateFilters,
    toggleMaterial,
    setPage,
    resetFilters,
    retry
  } = useExamsArchiveState(initialData, initialFilters, pageSize)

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
        facets={data.facets}
        resultsCountLabel={countLabel}
        onChange={updateFilters}
        onToggleMaterial={toggleMaterial}
        onReset={resetFilters}
      />

      <ExamPaperList
        items={data.items}
        selectedMaterialIds={filters.materialIds}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onResetFilters={resetFilters}
        onRetry={retry}
        onPreview={setPreviewExam}
      />

      {!isLoading && !hasError && (
        <ArchivePagination
          pagination={data.pagination}
          getPageHref={(targetPage) => buildArchiveUrl({ ...filters, page: targetPage })}
          onPageChange={setPage}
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

export default function ExamsArchiveView({
  initialData,
  initialFilters,
  initialLanguage,
  initialViewportTier
}: ExamsArchiveViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <ExamsArchiveContent
        initialData={initialData}
        initialFilters={initialFilters}
        initialViewportTier={initialViewportTier}
      />
    </StudentIsland>
  )
}
