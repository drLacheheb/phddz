import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { ARCHIVE_LIST_PAGE_SIZES, resolveResponsivePageSize } from 'ui'

import { DEFAULT_EXAMS_SEARCH, examsSearchToFilters, parseExamsSearch } from '@/lib/route-search'
import { buildArchiveSearchParams, hasActiveArchiveFilters } from '@/modules/exams/lib/exams'
import { examsListQueryOptions } from '@/modules/exams/lib/exams-queries'
import ExamsArchiveView from '@/modules/exams/ui/views/exams-archive-view'
import { buildExamsArchiveSeo } from '@/modules/seo/lib/seo-archive-pages'
import { buildArchiveHead, buildErrorRouteHead } from '@/modules/seo/lib/seo-head'

export const Route = createFileRoute('/exams/')({
  validateSearch: parseExamsSearch,
  search: {
    middlewares: [stripSearchParams(DEFAULT_EXAMS_SEARCH)]
  },
  loaderDeps: ({ search }) => ({ search }),
  loader: async ({ context, deps, cause }) => {
    const filters = examsSearchToFilters(deps.search)
    const pageSize = resolveResponsivePageSize(context.initialViewportTier, ARCHIVE_LIST_PAGE_SIZES)
    const options = examsListQueryOptions(filters, pageSize)
    if (cause === 'stay') {
      void context.queryClient.query({ ...options, staleTime: 'static' }).catch(() => undefined)
      return { data: context.queryClient.getQueryData(options.queryKey), filters }
    }
    const data = await context.queryClient.query({ ...options, staleTime: 'static' })
    return { data, filters }
  },
  head: ({ loaderData, match }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const data = loaderData?.data
    const filters = loaderData?.filters ?? examsSearchToFilters(match.search)
    const items = data?.items ?? []
    return buildArchiveHead({
      basePath: '/exams',
      siteUrl: match.context.siteUrl,
      language: match.context.initialLanguage,
      searchParams: buildArchiveSearchParams(filters),
      hasActiveFilters: hasActiveArchiveFilters(filters),
      pagination: data?.pagination,
      fallbackItemCount: items.length,
      buildSeo: (meta) =>
        buildExamsArchiveSeo({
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
  component: ExamsArchiveView
})
