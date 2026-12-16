import type { PaginationMetaDto } from 'contracts'
import type { LanguageCode } from 'i18n'

export type RobotsPolicy = 'index' | 'noindex-follow' | 'noindex-nofollow'

export interface BreadcrumbItemInput {
  name: string
  url: string
}

export interface PaginationSeoMeta {
  robots: RobotsPolicy
  canonicalPath: string
  prevPath?: string | undefined
  nextPath?: string | undefined
  pageNumber: number
}

export const SITE_NAME = 'PhDDZ'
export const MAX_SEO_TITLE_LENGTH = 70
export const MAX_SEO_DESCRIPTION_LENGTH = 160
export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630

const ROBOTS_DIRECTIVES: Record<RobotsPolicy, string> = {
  index: 'index, follow, max-image-preview:large',
  'noindex-follow': 'noindex, follow',
  'noindex-nofollow': 'noindex, nofollow'
}

export function getRobotsContent(policy: RobotsPolicy): string {
  return ROBOTS_DIRECTIVES[policy]
}

export function getOgLocale(language: LanguageCode): { current: string; alternate: string } {
  return language === 'ar'
    ? { current: 'ar_DZ', alternate: 'en_US' }
    : { current: 'en_US', alternate: 'ar_DZ' }
}

export function getOgImageMeta(
  siteUrl: string,
  language: LanguageCode
): { url: string; alt: string } {
  if (language === 'ar') {
    return {
      url: `${siteUrl}/og-image-ar.png`,
      alt: 'PhDDZ: أرشيف امتحانات الدكتوراه وحزم الدروس في الإعلام الآلي بالجزائر'
    }
  }
  return {
    url: `${siteUrl}/og-image.png`,
    alt: 'PhDDZ: Algerian CS PhD Exams & University Course Packs Archive'
  }
}

export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

export function clampText(value: string, maxLength: number): string {
  const clean = normalizeWhitespace(value)
  if (clean.length <= maxLength) {
    return clean
  }
  const budget = Math.max(1, maxLength - 1)
  const slice = clean.slice(0, budget)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace >= Math.floor(budget * 0.6) ? slice.slice(0, lastSpace) : slice
  return `${cut.replace(/[\s,.;:–—-]+$/u, '')}…`
}

function formatTitleTail(suffix: string): string {
  const brandSuffix = ` | ${SITE_NAME}`
  const cleanSuffix = normalizeWhitespace(suffix)
  if (!cleanSuffix) {
    return brandSuffix
  }
  const separator = cleanSuffix.startsWith(':') ? '' : ' '
  return `${separator}${cleanSuffix}${brandSuffix}`
}

export function formatSeoTitle(
  primary: string,
  suffix = '',
  maxLength = MAX_SEO_TITLE_LENGTH
): string {
  const brandSuffix = ` | ${SITE_NAME}`
  const cleanPrimary = normalizeWhitespace(primary)
  const tail = formatTitleTail(suffix)
  const full = `${cleanPrimary}${tail}`
  if (full.length <= maxLength) {
    return full
  }
  const primaryBudget = maxLength - tail.length
  if (primaryBudget >= 14) {
    return `${clampText(cleanPrimary, primaryBudget)}${tail}`
  }
  const fallbackBody = full.slice(0, full.length - brandSuffix.length)
  return `${clampText(fallbackBody, maxLength - brandSuffix.length)}${brandSuffix}`
}

export function formatSeoDescription(raw: string, maxLength = MAX_SEO_DESCRIPTION_LENGTH): string {
  return clampText(raw, maxLength)
}

export function shortenUniversityName(name: string): string {
  const clean = normalizeWhitespace(name)
  const primaryPart = clean.split(/\s+[—–-]\s+/u)[0]?.trim()
  return primaryPart && primaryPart.length >= 3 ? primaryPart : clean
}

export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029')
}

export function buildOrganizationNode(siteUrl: string): Record<string, unknown> {
  return {
    '@type': 'Organization',
    '@id': `${siteUrl}/#organization`,
    name: SITE_NAME,
    url: siteUrl,
    logo: {
      '@type': 'ImageObject',
      url: `${siteUrl}/icon-512.png`,
      width: 512,
      height: 512
    }
  }
}

export function buildWebSiteNode(
  siteUrl: string,
  language: LanguageCode,
  includeSearchAction = false
): Record<string, unknown> {
  const description =
    language === 'ar'
      ? 'أرشيف مفتوح ومنسق لأوراق مسابقات الدكتوراه في الإعلام الآلي وحزم الدروس الجامعية بالجزائر.'
      : 'Open, curated archive of Algerian Computer Science PhD entrance exam papers and university course packs.'

  const node: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    name: SITE_NAME,
    url: siteUrl,
    inLanguage: ['en', 'ar'],
    description,
    publisher: { '@id': `${siteUrl}/#organization` }
  }

  if (includeSearchAction) {
    node.potentialAction = {
      '@type': 'SearchAction',
      target: `${siteUrl}/?q={search_term_string}`,
      'query-input': 'required name=search_term_string'
    }
  }

  return node
}

export function buildBreadcrumbList(
  siteUrl: string,
  language: LanguageCode,
  items: readonly BreadcrumbItemInput[]
): Record<string, unknown> {
  const homeLabel = language === 'ar' ? 'الرئيسية' : 'Home'
  const allItems: BreadcrumbItemInput[] = [{ name: homeLabel, url: `${siteUrl}/` }, ...items]

  return {
    '@type': 'BreadcrumbList',
    itemListElement: allItems.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url
    }))
  }
}

function buildPagePath(basePath: string, page: number): string {
  return page <= 1 ? basePath : `${basePath}?page=${String(page)}`
}

function hasOnlyValidPageParam(searchParams: URLSearchParams): boolean {
  if (searchParams.size === 0) {
    return true
  }
  const keys = Array.from(searchParams.keys())
  if (keys.length !== 1 || keys[0] !== 'page') {
    return false
  }
  const rawPage = searchParams.get('page')?.trim() ?? ''
  return /^[1-9]\d*$/.test(rawPage)
}

function isIndexablePageQuery(
  searchParams: URLSearchParams,
  hasActiveFilters: boolean,
  totalPages: number
): boolean {
  if (hasActiveFilters || !hasOnlyValidPageParam(searchParams)) {
    return false
  }
  const rawPage = searchParams.get('page')?.trim()
  if (!rawPage) {
    return true
  }
  const requestedPage = Number(rawPage)
  return requestedPage > 1 && requestedPage <= totalPages
}

export interface PaginationSeoInput {
  basePath: string
  searchParams: URLSearchParams
  hasActiveFilters: boolean
  pagination?: PaginationMetaDto | undefined
}

export function buildPaginationSeo(input: PaginationSeoInput): PaginationSeoMeta {
  const { basePath, searchParams, hasActiveFilters, pagination } = input
  const totalPages = Math.max(1, pagination?.totalPages ?? 1)
  const pageNumber = pagination?.page ?? 1

  if (!isIndexablePageQuery(searchParams, hasActiveFilters, totalPages)) {
    return {
      robots: 'noindex-follow',
      canonicalPath: basePath,
      pageNumber
    }
  }

  return {
    robots: 'index',
    canonicalPath: buildPagePath(basePath, pageNumber),
    prevPath: pageNumber > 1 ? buildPagePath(basePath, pageNumber - 1) : undefined,
    nextPath: pageNumber < totalPages ? buildPagePath(basePath, pageNumber + 1) : undefined,
    pageNumber
  }
}
