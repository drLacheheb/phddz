import {
  type CourseSheetCategory,
  createEmptyPagination,
  type PublicCoursePackFacetsDto,
  type PublicCoursePackListResponseDto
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
import StudentIsland from '@/components/student-island'
import { fetchPublicCoursesClient } from '@/lib/api'
import {
  buildCourseSearchParams,
  EMPTY_COURSE_FILTERS,
  hasActiveCourseFilters,
  parseCourseFiltersFromSearchParams,
  type PublicCourseFilters
} from '@/lib/courses'

import CourseFilterBar from '../components/course-filter-bar'
import CoursePackList from '../components/course-pack-list'

const EMPTY_FACETS: PublicCoursePackFacetsDto = {
  totalPacks: 0,
  universities: [],
  materials: [],
  academicYears: [],
  semesters: [],
  languages: [],
  categories: []
}

function toggleCategory(
  list: CourseSheetCategory[],
  category: CourseSheetCategory
): CourseSheetCategory[] {
  return list.includes(category) ? list.filter((item) => item !== category) : [...list, category]
}

function buildCoursesUrl(filters: PublicCourseFilters): string {
  const params = buildCourseSearchParams(filters)
  return params.size > 0 ? `/courses?${params.toString()}` : '/courses'
}

interface CoursesArchiveViewProps {
  initialData: PublicCoursePackListResponseDto | null
  initialFilters: PublicCourseFilters
  initialLanguage?: LanguageCode | undefined
  initialViewportTier?: ViewportTier | undefined
}

function buildCourseRequestKey(url: string, pageSize: number, reloadNonce: number): string {
  return `${url}::${String(pageSize)}::${String(reloadNonce)}`
}

function syncCourseHistory(nextUrl: string, mode: 'replace' | 'push'): void {
  if (`${window.location.pathname}${window.location.search}` === nextUrl) {
    return
  }
  if (mode === 'push') {
    window.history.pushState(window.history.state, '', nextUrl)
  } else {
    window.history.replaceState(window.history.state, '', nextUrl)
  }
}

function resolveCourseSyncUrl(params: {
  filters: PublicCourseFilters
  initialFilters: PublicCourseFilters
  initialData: PublicCoursePackListResponseDto | null
  pageSize: number
}): string {
  const { filters, initialFilters, initialData, pageSize } = params
  const ssrClampedInitial =
    initialData !== null &&
    initialData.pagination.pageSize === pageSize &&
    filters === initialFilters
  return buildCoursesUrl(
    ssrClampedInitial ? { ...filters, page: initialData.pagination.page } : filters
  )
}

function useCoursePopState(
  setFilters: Dispatch<SetStateAction<PublicCourseFilters>>,
  historyMode: RefObject<'replace' | 'push'>
): void {
  useEffect(() => {
    function handlePopState(): void {
      historyMode.current = 'replace'
      setFilters(parseCourseFiltersFromSearchParams(new URLSearchParams(window.location.search)))
    }
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.removeEventListener('popstate', handlePopState)
    }
  }, [historyMode, setFilters])
}

function useCoursesArchiveState(
  initialData: PublicCoursePackListResponseDto | null,
  initialFilters: PublicCourseFilters,
  pageSize: number
) {
  const [filters, setFilters] = useState<PublicCourseFilters>(() => initialFilters)
  const [data, setData] = useState<PublicCoursePackListResponseDto>(
    initialData ?? { items: [], facets: EMPTY_FACETS, pagination: createEmptyPagination() }
  )
  const [isLoading, setIsLoading] = useState(initialData === null)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const lastFetchedKey = useRef<string | null>(
    initialData
      ? buildCourseRequestKey(
          buildCoursesUrl({ ...initialFilters, page: initialData.pagination.page }),
          initialData.pagination.pageSize,
          0
        )
      : null
  )
  const prevQuery = useRef(initialFilters.query)
  const historyMode = useRef<'replace' | 'push'>('replace')

  useCoursePopState(setFilters, historyMode)

  useEffect(() => {
    const nextUrl = resolveCourseSyncUrl({ filters, initialFilters, initialData, pageSize })
    syncCourseHistory(nextUrl, historyMode.current)
    historyMode.current = 'replace'

    const requestKey = buildCourseRequestKey(nextUrl, pageSize, reloadNonce)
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
        fetchPublicCoursesClient(filters, controller.signal, pageSize)
          .then((nextData) => {
            const resolvedPage = nextData.pagination.page
            const clampedUrl = buildCoursesUrl({ ...filters, page: resolvedPage })
            lastFetchedKey.current = buildCourseRequestKey(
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

  const updateFilters = (next: PublicCourseFilters) => {
    historyMode.current = 'replace'
    setFilters({ ...next, page: 1 })
  }

  const toggleRequiredCategory = (category: CourseSheetCategory) => {
    historyMode.current = 'replace'
    setFilters((current) => ({
      ...current,
      requiredCategories: toggleCategory(current.requiredCategories, category),
      page: 1
    }))
  }

  const setPage = (nextPage: number) => {
    historyMode.current = 'push'
    setFilters((current) => ({ ...current, page: nextPage }))
  }

  const resetFilters = () => {
    historyMode.current = 'replace'
    setFilters(EMPTY_COURSE_FILTERS)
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
    toggleRequiredCategory,
    setPage,
    resetFilters,
    retry
  }
}

function CoursesArchiveContent({
  initialData,
  initialFilters,
  initialViewportTier
}: CoursesArchiveViewProps) {
  const { t } = useTranslation()
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES, initialViewportTier)
  const {
    filters,
    data,
    isLoading,
    hasError,
    updateFilters,
    toggleRequiredCategory,
    setPage,
    resetFilters,
    retry
  } = useCoursesArchiveState(initialData, initialFilters, pageSize)

  const hasActive = hasActiveCourseFilters(filters)
  const shown = data.pagination.totalItems
  const total = data.facets.totalPacks
  const countLabel =
    shown === total
      ? t('courses.packCount', { count: total })
      : t('courses.packCountFiltered', { shown, count: total })

  return (
    <div className="max-w-site mx-auto px-4 sm:px-6 py-6 flex flex-col gap-5">
      <section aria-labelledby="courses-title" className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 id="courses-title" className="text-xl font-semibold tracking-tight">
            {t('courses.title')}
          </h1>
          <span className="text-xs text-muted-foreground tabular-nums">{countLabel}</span>
        </div>
        <p className="text-sm text-muted-foreground max-w-prose text-pretty">
          {t('courses.subtitle')}
        </p>
      </section>

      <CourseFilterBar
        filters={filters}
        facets={data.facets}
        resultsCountLabel={countLabel}
        onChange={updateFilters}
        onToggleCategory={toggleRequiredCategory}
        onReset={resetFilters}
      />

      <CoursePackList
        items={data.items}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onResetFilters={resetFilters}
        onRetry={retry}
      />

      {!isLoading && !hasError && (
        <ArchivePagination
          pagination={data.pagination}
          getPageHref={(targetPage) => buildCoursesUrl({ ...filters, page: targetPage })}
          onPageChange={setPage}
        />
      )}
    </div>
  )
}

export default function CoursesArchiveView({
  initialData,
  initialFilters,
  initialLanguage,
  initialViewportTier
}: CoursesArchiveViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <CoursesArchiveContent
        initialData={initialData}
        initialFilters={initialFilters}
        initialViewportTier={initialViewportTier}
      />
    </StudentIsland>
  )
}
