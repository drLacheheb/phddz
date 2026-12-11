import type {
  CourseSheetCategory,
  PublicCoursePackFacetsDto,
  PublicCoursePackListResponseDto
} from 'contracts'
import type { LanguageCode } from 'i18n'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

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

interface CoursesArchiveViewProps {
  initialData: PublicCoursePackListResponseDto | null
  initialFilters: PublicCourseFilters
  initialLanguage?: LanguageCode
}

function CoursesArchiveContent({ initialData, initialFilters }: CoursesArchiveViewProps) {
  const { t } = useTranslation()
  const [filters, setFilters] = useState<PublicCourseFilters>(initialFilters)
  const [data, setData] = useState<PublicCoursePackListResponseDto>(
    initialData ?? { items: [], facets: EMPTY_FACETS }
  )
  const [isLoading, setIsLoading] = useState(initialData === null)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)
  const isFirstRender = useRef(true)
  const prevQuery = useRef(initialFilters.query)

  useEffect(() => {
    function handlePopState(): void {
      const nextFilters = parseCourseFiltersFromSearchParams(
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
    const params = buildCourseSearchParams(filters)
    const nextUrl = params.size > 0 ? `/courses?${params.toString()}` : '/courses'
    if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
      window.history.replaceState(window.history.state, '', nextUrl)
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
      fetchPublicCoursesClient(filters, controller.signal)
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

  const hasActive = hasActiveCourseFilters(filters)
  const shown = data.items.length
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
        <p className="text-xs sm:text-sm text-muted-foreground max-w-prose text-pretty">
          {t('courses.subtitle')}
        </p>
      </section>

      <CourseFilterBar
        filters={filters}
        facets={data.facets}
        onChange={setFilters}
        onToggleCategory={(category) => {
          setFilters((current) => ({
            ...current,
            requiredCategories: toggleCategory(current.requiredCategories, category)
          }))
        }}
        onReset={() => {
          setFilters(EMPTY_COURSE_FILTERS)
        }}
      />

      <CoursePackList
        items={data.items}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onResetFilters={() => {
          setFilters(EMPTY_COURSE_FILTERS)
        }}
        onRetry={() => {
          setReloadNonce((current) => current + 1)
        }}
      />
    </div>
  )
}

export default function CoursesArchiveView({
  initialData,
  initialFilters,
  initialLanguage
}: CoursesArchiveViewProps) {
  return (
    <StudentIsland initialLanguage={initialLanguage}>
      <CoursesArchiveContent initialData={initialData} initialFilters={initialFilters} />
    </StudentIsland>
  )
}
