import { createFileRoute, notFound } from '@tanstack/react-router'

import { materialHubQueryOptions } from '@/modules/materials/lib/materials-queries'
import MaterialHubView, {
  MissingMaterialView
} from '@/modules/materials/ui/views/material-hub-view'
import { buildMaterialHubSeo } from '@/modules/seo/lib/seo-detail-pages'
import { buildErrorRouteHead, buildRouteHead } from '@/modules/seo/lib/seo-head'

export const Route = createFileRoute('/materials/$slug')({
  loader: async ({ context, params }) => {
    const hub = params.slug
      ? await context.queryClient.query(materialHubQueryOptions(params.slug))
      : null
    if (!hub) {
      throw notFound()
    }
    return { hub }
  },
  head: ({ loaderData, match, params }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const { siteUrl, initialLanguage } = match.context
    const hub = loaderData?.hub ?? null
    const slug = hub?.material.slug ?? params.slug
    const canonicalPath = `/materials/${encodeURIComponent(slug)}`
    const seo = buildMaterialHubSeo({
      siteUrl,
      language: initialLanguage,
      canonicalPath,
      hub
    })
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: hub ? canonicalPath : null,
      ogType: 'website',
      robots: hub ? 'index' : 'noindex-nofollow'
    })
  },
  notFoundComponent: MissingMaterialView,
  component: MaterialHubView
})
