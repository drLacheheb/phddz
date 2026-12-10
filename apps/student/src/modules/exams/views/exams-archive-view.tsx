import type { PublicExamFacetsDto, PublicExamListResponseDto } from 'contracts'
import type { LanguageCode } from 'i18n'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import StudentIsland from '@/components/student-island'
import { fetchPublicExamsClient } from '@/lib/api'
import {
  buildArchiveSearchParams,
  EMPTY_ARCHIVE_FILTERS,
  hasActiveArchiveFilters,
  parseArchiveFiltersFromSearchParams,
  type PublicArchiveFilters
} from '@/lib/exams'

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

interface ExamsArchiveViewProps {
  initialData: PublicExamListResponseDto | null
  initialFilters: PublicArchiveFilters
  initialLanguage?: LanguageCode
}

function ExamsArchiveContent({ initialData, initialFilters }: ExamsArchiveViewProps) {
  const { t } = useTranslation()
  const [filters, setFilters] = useState<PublicArchiveFilters>(initialFilters)
  const [data, setData] = useState<PublicExamListResponseDto>(
    initialData ?? { items: [], facets: EMPTY_FACETS }
  )
  const [isLoading, setIsLoading] = useState(initialData === null)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const isFirstRender = useRef(true)
  const prevQuery = useRef(initialFilters.query)

  useEffect(() => {
    function handlePopState(): void {
      const nextFilters = parseArchiveFiltersFromSearchParams(
        new URLSearchParams(window.location.search)
      )
      setFilters(nextFilters)
    }

    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  useEffect(() => {
    const params = buildArchiveSearchParams(filters)
    const nextUrl = params.size > 0 ? `/exams?${params.toString()}` : '/exams'
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(null, '', nextUrl)
    }

    if (isFirstRender.current) {
      isFirstRender.current = false
      if (initialData !== null) {
        return
      }
    }

    const queryChanged = prevQuery.current !== filters.query
    prevQuery.current = filters.query

    const controller = new AbortController()
    const delayMs = queryChanged ? 220 : 0
    const timer = window.setTimeout(() => {
      setIsLoading(true)
      setHasError(false)
      fetchPublicExamsClient(filters, controller.signal)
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
    }, delayMs)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [filters, initialData, reloadNonce])

  const hasActive = hasActiveArchiveFilters(filters)
  const shown = data.items.length
  const total = data.facets.totalPapers
  const countLabel =
    shown === total
      ? t('archive.paperCount', { count: total })
      : t('archive.paperCountFiltered', { shown, count: total })

  return (
    <div className="max-w-[1120px] mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <section aria-labelledby="archive-title" className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 id="archive-title" className="text-xl font-semibold tracking-tight">
            {t('archive.title')}
          </h1>
          <span className="text-xs text-muted-foreground tabular-nums">{countLabel}</span>
        </div>
        <p className="text-xs sm:text-sm text-muted-foreground text-pretty">
          {t('archive.subtitle')}
        </p>
      </section>

      <ArchiveFilterBar
        filters={filters}
        facets={data.facets}
        onChange={setFilters}
        onToggleMaterial={(materialId) => {
          setFilters((current) => ({
            ...current,
            materialIds: toggleListItem(current.materialIds, materialId)
          }))
        }}
        onReset={() => {
          setFilters(EMPTY_ARCHIVE_FILTERS)
        }}
      />

      <ExamPaperList
        items={data.items}
        selectedMaterialIds={filters.materialIds}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onToggleMaterial={(materialId) => {
          setFilters((current) => ({
            ...current,
            materialIds: toggleListItem(current.materialIds, materialId)
          }))
        }}
        onResetFilters={() => {
          setFilters(EMPTY_ARCHIVE_FILTERS)
        }}
        onRetry={() => {
          setReloadNonce((current) => current + 1)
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
