import { createFileRoute, stripSearchParams } from '@tanstack/react-router'

import { DEFAULT_CONTRIBUTE_SEARCH, parseContributeSearch } from '@/lib/route-search'
import ContributeView from '@/modules/contribute/ui/views/contribute-view'
import { buildContributeSeo } from '@/modules/seo/lib/seo-archive-pages'
import { buildRouteHead } from '@/modules/seo/lib/seo-head'

export const Route = createFileRoute('/contribute')({
  validateSearch: parseContributeSearch,
  search: {
    middlewares: [stripSearchParams(DEFAULT_CONTRIBUTE_SEARCH)]
  },
  head: ({ match }) => {
    const { siteUrl, initialLanguage } = match.context
    const seo = buildContributeSeo(siteUrl, initialLanguage)
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: '/contribute',
      robots: match.search.mode ? 'noindex-follow' : 'index'
    })
  },
  component: ContributeView
})
