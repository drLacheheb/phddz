import { createFileRoute } from '@tanstack/react-router'

import { parseContributeSearch, stringifySearchParams } from '@/lib/route-search'
import ContributeView from '@/modules/contribute/ui/views/contribute-view'
import { buildContributeSeo } from '@/modules/seo/lib/seo-archive-pages'
import { buildRouteHead } from '@/modules/seo/lib/seo-head'

export const Route = createFileRoute('/contribute')({
  validateSearch: (search) => parseContributeSearch(search),
  head: ({ match }) => {
    const { siteUrl, initialLanguage } = match.context
    const seo = buildContributeSeo(siteUrl, initialLanguage)
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: '/contribute',
      robots: stringifySearchParams(match.search) ? 'noindex-follow' : 'index'
    })
  },
  component: ContributeView
})
