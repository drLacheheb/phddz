import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import {
  type CourseSheetCategory,
  createEmptyPagination,
  type PublicCoursePackFacetsDto,
  type PublicCoursePackListResponseDto
} from 'contracts/client'
import { useTranslation } from 'react-i18next'
import { ARCHIVE_LIST_PAGE_SIZES, useResponsivePageSize } from 'ui'

import { coursesSearchToFilters, filtersToCoursesSearch } from '@/lib/route-search'
import {
  buildCourseSearchParams,
  EMPTY_COURSE_FILTERS,
  hasActiveCourseFilters,
  type PublicCourseFilters
} from '@/modules/courses/lib/courses'
import { coursesListQueryOptions } from '@/modules/courses/lib/courses-queries'
import { useClampPage } from '@/modules/shell/hooks/use-clamp-page'
import { useDebouncedSearch } from '@/modules/shell/hooks/use-debounced-search'
import ArchivePagination from '@/modules/shell/ui/components/archive-pagination'

import CourseFilterBar from '../components/course-filter-bar'
import CoursePackList from '../components/course-pack-list'

const rootRouteApi = getRouteApi('__root__')
const coursesRouteApi = getRouteApi('/courses/')

const EMPTY_FACETS: PublicCoursePackFacetsDto = {
  totalPacks: 0,
  universities: [],
  materials: [],
  academicYears: [],
  semesters: [],
  languages: [],
  categories: []
}

const EMPTY_LIST: PublicCoursePackListResponseDto = {
  items: [],
  facets: EMPTY_FACETS,
  pagination: createEmptyPagination()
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

export default function CoursesArchiveView() {
  const { t } = useTranslation()
  const { initialViewportTier } = rootRouteApi.useRouteContext()
  const search = coursesRouteApi.useSearch()
  const navigate = coursesRouteApi.useNavigate()
  const filters = coursesSearchToFilters(search)
  const pageSize = useResponsivePageSize(ARCHIVE_LIST_PAGE_SIZES, initialViewportTier)

  function updateFilters(
    updater: (current: PublicCourseFilters) => PublicCourseFilters,
    replace = true
  ): void {
    void navigate({
      search: (prev) => filtersToCoursesSearch(updater(coursesSearchToFilters(prev))),
      replace
    })
  }

  const debounced = useDebouncedSearch(filters.query, 220, (nextQuery) => {
    updateFilters((current) => ({ ...current, query: nextQuery, page: 1 }), true)
  })

  const query = useQuery({
    ...coursesListQueryOptions(filters, pageSize),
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
        queryValue={debounced.value}
        facets={data.facets}
        resultsCountLabel={countLabel}
        onQueryChange={debounced.handleChange}
        onChange={(patch) => {
          updateFilters((current) => ({ ...current, ...patch, page: 1 }), true)
        }}
        onToggleCategory={(category) => {
          updateFilters(
            (current) => ({
              ...current,
              requiredCategories: toggleCategory(current.requiredCategories, category),
              page: 1
            }),
            true
          )
        }}
        onReset={() => {
          debounced.resetDraft()
          updateFilters(() => EMPTY_COURSE_FILTERS, true)
        }}
      />

      <CoursePackList
        items={data.items}
        isLoading={isLoading}
        hasError={hasError}
        hasActiveFilters={hasActive}
        onResetFilters={() => {
          debounced.resetDraft()
          updateFilters(() => EMPTY_COURSE_FILTERS, true)
        }}
        onRetry={() => {
          void query.refetch()
        }}
      />

      {!isLoading && !hasError && (
        <ArchivePagination
          pagination={data.pagination}
          getPageHref={(targetPage) => buildCoursesUrl({ ...filters, page: targetPage })}
          onPageChange={(nextPage) => {
            updateFilters((current) => ({ ...current, page: nextPage }), false)
          }}
        />
      )}
    </div>
  )
}
