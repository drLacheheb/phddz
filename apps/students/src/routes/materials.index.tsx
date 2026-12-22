import { createFileRoute, stripSearchParams } from '@tanstack/react-router'

import { DEFAULT_MATERIALS_SEARCH, parseMaterialsSearch } from '@/lib/route-search'
import { materialsListQueryOptions } from '@/modules/materials/lib/materials-queries'
import MaterialsDirectoryView from '@/modules/materials/ui/views/materials-directory-view'
import { buildMaterialsDirectorySeo } from '@/modules/seo/lib/seo-archive-pages'
import { buildErrorRouteHead, buildRouteHead } from '@/modules/seo/lib/seo-head'
import { RouteDetailPendingSkeleton } from '@/modules/shell/ui/components/route-pending-skeleton'

export const Route = createFileRoute('/materials/')({
  validateSearch: parseMaterialsSearch,
  search: {
    middlewares: [stripSearchParams(DEFAULT_MATERIALS_SEARCH)]
  },
  loader: async ({ context }) => {
    const data = await context.queryClient.query({
      ...materialsListQueryOptions(),
      staleTime: 'static'
    })
    return { data }
  },
  head: ({ loaderData, match }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const { siteUrl, initialLanguage } = match.context
    const materials = loaderData?.data.items ?? []
    const isFilteredView = Boolean(match.search.query || match.search.only || match.search.page > 1)
    const seo = buildMaterialsDirectorySeo(siteUrl, initialLanguage, materials)
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: '/materials',
      robots: isFilteredView ? 'noindex-follow' : 'index'
    })
  },
  pendingComponent: RouteDetailPendingSkeleton,
  component: MaterialsDirectoryView
})
