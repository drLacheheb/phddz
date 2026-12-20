import type { PaginationMetaDto } from 'contracts/client'
import type { LanguageCode } from 'i18n'

import {
  buildPaginationSeo,
  getOgImageMeta,
  getOgLocale,
  getRobotsContent,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  type PaginationSeoMeta,
  type RobotsPolicy,
  serializeJsonLd,
  SITE_NAME
} from './seo'
import type { PageSeoMetadata } from './seo-archive-pages'

export interface RouteHeadInput {
  siteUrl: string
  language: LanguageCode
  seo: PageSeoMetadata
  canonicalPath?: string | null | undefined
  robots?: RobotsPolicy | undefined
  ogType?: 'website' | 'article' | undefined
  prevPath?: string | undefined
  nextPath?: string | undefined
  publishedTime?: string | undefined
  modifiedTime?: string | undefined
}

function buildOptionalArticleMeta(
  ogType: 'website' | 'article',
  publishedTime?: string,
  modifiedTime?: string
) {
  if (ogType !== 'article') {
    return []
  }
  return [
    ...(publishedTime ? [{ property: 'article:published_time', content: publishedTime }] : []),
    ...(modifiedTime ? [{ property: 'article:modified_time', content: modifiedTime }] : [])
  ]
}

function buildPaginationLinks(options: {
  siteUrl: string
  canonicalUrl: string | null
  prevPath?: string | undefined
  nextPath?: string | undefined
}) {
  const { siteUrl, canonicalUrl, prevPath, nextPath } = options
  return [
    ...(canonicalUrl ? [{ rel: 'canonical', href: canonicalUrl }] : []),
    ...(prevPath ? [{ rel: 'prev', href: `${siteUrl}${prevPath}` }] : []),
    ...(nextPath ? [{ rel: 'next', href: `${siteUrl}${nextPath}` }] : [])
  ]
}

export function buildRouteHead(input: RouteHeadInput) {
  const { siteUrl, language, seo, canonicalPath, robots = 'index', ogType = 'website' } = input
  const canonicalUrl = canonicalPath ? `${siteUrl}${canonicalPath}` : null
  const ogLocale = getOgLocale(language)
  const ogImage = getOgImageMeta(siteUrl, language)

  return {
    meta: [
      { title: seo.title },
      { name: 'description', content: seo.description },
      { name: 'robots', content: getRobotsContent(robots) },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:locale', content: ogLocale.current },
      { property: 'og:locale:alternate', content: ogLocale.alternate },
      { property: 'og:title', content: seo.title },
      { property: 'og:description', content: seo.description },
      ...(canonicalUrl ? [{ property: 'og:url', content: canonicalUrl }] : []),
      { property: 'og:image', content: ogImage.url },
      { property: 'og:image:width', content: String(OG_IMAGE_WIDTH) },
      { property: 'og:image:height', content: String(OG_IMAGE_HEIGHT) },
      { property: 'og:image:type', content: 'image/png' },
      { property: 'og:image:alt', content: ogImage.alt },
      { property: 'og:type', content: ogType },
      ...buildOptionalArticleMeta(ogType, input.publishedTime, input.modifiedTime),
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: seo.title },
      { name: 'twitter:description', content: seo.description },
      { name: 'twitter:image', content: ogImage.url },
      { name: 'twitter:image:alt', content: ogImage.alt }
    ],
    links: buildPaginationLinks({
      siteUrl,
      canonicalUrl,
      prevPath: input.prevPath,
      nextPath: input.nextPath
    }),
    scripts: seo.jsonLd
      ? [{ type: 'application/ld+json', children: serializeJsonLd(seo.jsonLd) }]
      : []
  }
}

/** Builds temporary-error route head metadata so 500 error states are never mislabeled as 404. */
export function buildErrorRouteHead(context: { siteUrl: string; initialLanguage: LanguageCode }) {
  const { siteUrl, initialLanguage } = context
  const title =
    initialLanguage === 'ar'
      ? 'تعذر تحميل الصفحة مؤقتاً | PhDDZ'
      : 'Service Temporarily Unavailable | PhDDZ'
  const alternateTitle =
    initialLanguage === 'ar'
      ? 'Service Temporarily Unavailable | PhDDZ'
      : 'تعذر تحميل الصفحة مؤقتاً | PhDDZ'
  const description =
    initialLanguage === 'ar'
      ? 'واجه الخادم مشكلة مؤقتة أثناء تحميل هذه الصفحة. يرجى إعادة المحاولة لاحقاً.'
      : 'The archive server encountered a temporary error while loading this page. Please try again shortly.'

  return buildRouteHead({
    siteUrl,
    language: initialLanguage,
    seo: { title, alternateTitle, description },
    canonicalPath: null,
    robots: 'noindex-nofollow',
    ogType: 'website'
  })
}

export interface ArchiveHeadInput {
  basePath: '/exams' | '/courses'
  siteUrl: string
  language: LanguageCode
  searchStr: string
  hasActiveFilters: boolean
  pagination?: PaginationMetaDto | undefined
  fallbackItemCount: number
  buildSeo: (
    meta: PaginationSeoMeta & { totalItems: number; pageOffset: number }
  ) => PageSeoMetadata
}

export function buildArchiveHead(input: ArchiveHeadInput) {
  const { pagination, siteUrl, language } = input
  const paginationSeo = buildPaginationSeo({
    basePath: input.basePath,
    searchParams: new URLSearchParams(input.searchStr),
    hasActiveFilters: input.hasActiveFilters,
    pagination
  })
  const totalItems = pagination?.totalItems ?? input.fallbackItemCount
  const pageOffset = (paginationSeo.pageNumber - 1) * (pagination?.pageSize ?? 12)
  const seo = input.buildSeo({ ...paginationSeo, totalItems, pageOffset })

  return buildRouteHead({
    siteUrl,
    language,
    seo,
    canonicalPath: paginationSeo.canonicalPath,
    prevPath: paginationSeo.prevPath,
    nextPath: paginationSeo.nextPath,
    robots: paginationSeo.robots
  })
}
