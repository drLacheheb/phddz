import {
  createEmptyPagination,
  type ExamPaperDto,
  type PublicExamFacetsDto,
  type PublicExamListResponseDto
} from 'contracts'
import type { LanguageCode } from 'i18n'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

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
  initialLanguage?: LanguageCode
}

function useExamsArchiveState(
  initialData: PublicExamListResponseDto | null,
  initialFilters: PublicArchiveFilters
) {
  const [filters, setFilters] = useState<PublicArchiveFilters>(() => ({
    ...initialFilters,
    page: initialData?.pagination.page ?? initialFilters.page
  }))
  const [data, setData] = useState<PublicExamListResponseDto>(
    initialData ?? { items: [], facets: EMPTY_FACETS, pagination: createEmptyPagination() }
  )
  const [isLoading, setIsLoading] = useState(initialData === null)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const isFirstRender = useRef(true)
  const prevQuery = useRef(initialFilters.query)
  const historyMode = useRef<'replace' | 'push'>('replace')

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
  }, [])

  useEffect(() => {
    const nextUrl = buildArchiveUrl(filters)
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      if (historyMode.current === 'push') {
        window.history.pushState(window.history.state, '', nextUrl)
      } else {
        window.history.replaceState(window.history.state, '', nextUrl)
      }
    }
    historyMode.current = 'replace'

    if (isFirstRender.current) {
      isFirstRender.current = false
      if (initialData !== null) {
        return
      }
    }

    const queryChanged = prevQuery.current !== filters.query
    prevQuery.current = filters.query
    const controller = new AbortController()
    const timer = window.setTimeout(
      () => {
        setIsLoading(true)
        setHasError(false)
        fetchPublicExamsClient(filters, controller.signal)
          .then((nextData) => {
            setData(nextData)
            setIsLoading(false)
            if (nextData.pagination.page !== filters.page) {
              historyMode.current = 'replace'
              setFilters((current) => ({ ...current, page: nextData.pagination.page }))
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
  }, [filters, initialData, reloadNonce])

  function updateFilters(next: PublicArchiveFilters) {
    historyMode.current = 'replace'
    setFilters({ ...next, page: 1 })
  }

  function toggleMaterial(materialId: string) {
    historyMode.current = 'replace'
    setFilters((current) => ({
      ...current,
      materialIds: toggleListItem(current.materialIds, materialId),
      page: 1
    }))
  }

  function setPage(nextPage: number) {
    historyMode.current = 'push'
    setFilters((current) => ({ ...current, page: nextPage }))
  }

  function resetFilters() {
    historyMode.current = 'replace'
    setFilters(EMPTY_ARCHIVE_FILTERS)
  }

  function retry() {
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

function ExamsArchiveContent({ initialData, initialFilters }: ExamsArchiveViewProps) {
  const { t } = useTranslation()
  const [previewExam, setPreviewExam] = useState<ExamPaperDto | null>(null)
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
  } = useExamsArchiveState(initialData, initialFilters)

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
  initialLanguage
}: ExamsArchiveViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <ExamsArchiveContent initialData={initialData} initialFilters={initialFilters} />
    </StudentIsland>
  )
}
