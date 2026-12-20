import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { ARCHIVE_LIST_PAGE_SIZES, resolveResponsivePageSize } from 'ui'

import {
  coursesSearchToFilters,
  DEFAULT_COURSES_SEARCH,
  parseCoursesSearch,
  stringifySearchParams,
  stripDefaultSearchValues
} from '@/lib/route-search'
import { hasActiveCourseFilters } from '@/modules/courses/lib/courses'
import { coursesListQueryOptions } from '@/modules/courses/lib/courses-queries'
import CoursesArchiveView from '@/modules/courses/ui/views/courses-archive-view'
import { buildCoursesArchiveSeo } from '@/modules/seo/lib/seo-archive-pages'
import { buildArchiveHead, buildErrorRouteHead } from '@/modules/seo/lib/seo-head'

export const Route = createFileRoute('/courses/')({
  validateSearch: parseCoursesSearch,
  search: {
    middlewares: [stripSearchParams(DEFAULT_COURSES_SEARCH)]
  },
  loaderDeps: ({ search }) => ({ search }),
  loader: async ({ context, deps }) => {
    const filters = coursesSearchToFilters(deps.search)
    const pageSize = resolveResponsivePageSize(context.initialViewportTier, ARCHIVE_LIST_PAGE_SIZES)
    const data = await context.queryClient.query(coursesListQueryOptions(filters, pageSize))
    return { data, filters }
  },
  head: ({ loaderData, match }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const data = loaderData?.data
    const filters = loaderData?.filters ?? coursesSearchToFilters(match.search)
    const items = data?.items ?? []
    return buildArchiveHead({
      basePath: '/courses',
      siteUrl: match.context.siteUrl,
      language: match.context.initialLanguage,
      searchStr: stringifySearchParams(
        stripDefaultSearchValues(match.search, DEFAULT_COURSES_SEARCH)
      ),
      hasActiveFilters: hasActiveCourseFilters(filters),
      pagination: data?.pagination,
      fallbackItemCount: items.length,
      buildSeo: (meta) =>
        buildCoursesArchiveSeo({
          siteUrl: match.context.siteUrl,
          language: match.context.initialLanguage,
          canonicalPath: meta.canonicalPath,
          pageNumber: meta.pageNumber,
          items,
          totalItems: meta.totalItems,
          pageOffset: meta.pageOffset
        })
    })
  },
  component: CoursesArchiveView
})
