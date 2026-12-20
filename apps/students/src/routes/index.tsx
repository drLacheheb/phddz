import { createFileRoute, stripSearchParams } from '@tanstack/react-router'

import {
  DEFAULT_HOME_SEARCH,
  parseHomeSearch,
  stringifySearchParams,
  stripDefaultSearchValues
} from '@/lib/route-search'
import { homeDiscoveryQueryOptions, homeSearchQueryOptions } from '@/modules/home/lib/home-queries'
import LandingHubView from '@/modules/home/ui/views/landing-hub-view'
import { buildHomeSeo } from '@/modules/seo/lib/seo-archive-pages'
import { buildErrorRouteHead, buildRouteHead } from '@/modules/seo/lib/seo-head'

export const Route = createFileRoute('/')({
  validateSearch: parseHomeSearch,
  search: {
    middlewares: [stripSearchParams(DEFAULT_HOME_SEARCH)]
  },
  loaderDeps: ({ search }) => ({ q: search.q }),
  loader: async ({ context, deps }) => {
    const [discovery] = await Promise.all([
      context.queryClient.query(homeDiscoveryQueryOptions()),
      deps.q ? context.queryClient.query(homeSearchQueryOptions(deps.q)).catch(() => null) : null
    ])
    return { discovery }
  },
  head: ({ loaderData, match }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const { siteUrl, initialLanguage } = match.context
    const seo = buildHomeSeo(siteUrl, initialLanguage, loaderData?.discovery.totals)
    const nonDefaultSearch = stringifySearchParams(
      stripDefaultSearchValues(match.search, DEFAULT_HOME_SEARCH)
    )
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: '/',
      robots: nonDefaultSearch ? 'noindex-follow' : 'index'
    })
  },
  component: LandingHubView
})
