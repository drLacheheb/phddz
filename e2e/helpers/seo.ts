import { type APIRequestContext, expect, type Page } from '@playwright/test'

export type ExpectedRobotsPolicy = 'index' | 'noindex-follow' | 'noindex-nofollow'

export interface SeoPageExpectation {
  canonicalUrl: string | null
  ogType: 'website' | 'article'
  robotsPolicy?: ExpectedRobotsPolicy
  expectedPrevUrl?: string | null
  expectedNextUrl?: string | null
  expectedSchemaTypes?: string[]
  expectedH1Count?: number
}

interface HeadingSummary {
  level: number
  text: string
}

interface LinkSummary {
  href: string
  accessibleName: string
}

interface PageSeoSnapshot {
  lang: string
  hasUtf8Charset: boolean
  titleCount: number
  title: string
  descriptionCount: number
  description: string | null
  generatorCount: number
  canonicalCount: number
  canonical: string | null
  prevLink: string | null
  nextLink: string | null
  hasFaviconIco: boolean
  hasFaviconSvg: boolean
  hasAppleTouchIcon: boolean
  hasManifest: boolean
  robots: string | null
  viewport: string | null
  ogSiteName: string | null
  ogLocale: string | null
  ogLocaleAlternate: string | null
  ogTitle: string | null
  ogDescription: string | null
  ogUrl: string | null
  ogImage: string | null
  ogImageWidth: string | null
  ogImageHeight: string | null
  ogImageType: string | null
  ogImageAlt: string | null
  ogType: string | null
  articlePublishedTime: string | null
  articleModifiedTime: string | null
  twitterCard: string | null
  twitterTitle: string | null
  twitterDescription: string | null
  twitterImage: string | null
  twitterImageAlt: string | null
  headings: HeadingSummary[]
  missingAltImages: string[]
  links: LinkSummary[]
  jsonLdRaw: string[]
}

const GENERIC_LINK_TEXTS = new Set([
  'click here',
  'here',
  'more',
  'read more',
  'learn more',
  'link',
  'go'
])

const EXPECTED_ROBOTS: Record<ExpectedRobotsPolicy, string> = {
  index: 'index, follow, max-image-preview:large',
  'noindex-follow': 'noindex, follow',
  'noindex-nofollow': 'noindex, nofollow'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function collectGraphNodes(parsed: unknown): Record<string, unknown>[] {
  if (!isRecord(parsed)) {
    return []
  }
  const nodes: Record<string, unknown>[] = []
  if (typeof parsed['@type'] === 'string') {
    nodes.push(parsed)
  }
  const graph = parsed['@graph']
  if (Array.isArray(graph)) {
    for (const node of graph) {
      if (isRecord(node) && typeof node['@type'] === 'string') {
        nodes.push(node)
      }
    }
  }
  return nodes
}

async function readPageSeoSnapshot(page: Page): Promise<PageSeoSnapshot> {
  return page.evaluate(() => {
    const getMeta = (selector: string): string | null =>
      document.querySelector(selector)?.getAttribute('content') ?? null
    const getLinkHref = (selector: string): string | null =>
      document.querySelector(selector)?.getAttribute('href') ?? null

    const charsetMeta = document.querySelector('meta[charset]')
    const hasUtf8Charset = (charsetMeta?.getAttribute('charset') ?? '').toLowerCase() === 'utf-8'

    const headings = Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((el) => ({
      level: Number(el.tagName.slice(1)),
      text: el.textContent.trim()
    }))

    const missingAltImages = Array.from(document.querySelectorAll('img'))
      .filter((img) => {
        if (
          img.getAttribute('aria-hidden') === 'true' ||
          img.getAttribute('role') === 'presentation'
        ) {
          return false
        }
        return (img.getAttribute('alt') ?? '').trim().length === 0
      })
      .map((img) => img.getAttribute('src') ?? '<inline-img>')

    const links = Array.from(document.querySelectorAll('a[href]'))
      .filter((anchor) => anchor.getAttribute('aria-hidden') !== 'true')
      .map((anchor) => ({
        href: (anchor.getAttribute('href') ?? '').trim(),
        accessibleName: (anchor.getAttribute('aria-label') ?? anchor.textContent)
          .replace(/\s+/g, ' ')
          .trim()
      }))

    const jsonLdRaw = Array.from(
      document.querySelectorAll('script[type="application/ld+json"]')
    ).map((el) => el.textContent.trim())

    return {
      lang: document.documentElement.lang.trim(),
      hasUtf8Charset,
      titleCount: document.querySelectorAll('head > title').length,
      title: document.title.trim(),
      descriptionCount: document.querySelectorAll('meta[name="description"]').length,
      description: getMeta('meta[name="description"]'),
      generatorCount: document.querySelectorAll('meta[name="generator"]').length,
      canonicalCount: document.querySelectorAll('link[rel="canonical"]').length,
      canonical: getLinkHref('link[rel="canonical"]'),
      prevLink: getLinkHref('link[rel="prev"]'),
      nextLink: getLinkHref('link[rel="next"]'),
      hasFaviconIco: document.querySelector('link[rel="icon"][href="/favicon.ico"]') !== null,
      hasFaviconSvg: document.querySelector('link[rel="icon"][href="/favicon.svg"]') !== null,
      hasAppleTouchIcon:
        document.querySelector('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]') !==
        null,
      hasManifest:
        document.querySelector('link[rel="manifest"][href="/site.webmanifest"]') !== null,
      robots: getMeta('meta[name="robots"]'),
      viewport: getMeta('meta[name="viewport"]'),
      ogSiteName: getMeta('meta[property="og:site_name"]'),
      ogLocale: getMeta('meta[property="og:locale"]'),
      ogLocaleAlternate: getMeta('meta[property="og:locale:alternate"]'),
      ogTitle: getMeta('meta[property="og:title"]'),
      ogDescription: getMeta('meta[property="og:description"]'),
      ogUrl: getMeta('meta[property="og:url"]'),
      ogImage: getMeta('meta[property="og:image"]'),
      ogImageWidth: getMeta('meta[property="og:image:width"]'),
      ogImageHeight: getMeta('meta[property="og:image:height"]'),
      ogImageType: getMeta('meta[property="og:image:type"]'),
      ogImageAlt: getMeta('meta[property="og:image:alt"]'),
      ogType: getMeta('meta[property="og:type"]'),
      articlePublishedTime: getMeta('meta[property="article:published_time"]'),
      articleModifiedTime: getMeta('meta[property="article:modified_time"]'),
      twitterCard: getMeta('meta[name="twitter:card"]'),
      twitterTitle: getMeta('meta[name="twitter:title"]'),
      twitterDescription: getMeta('meta[name="twitter:description"]'),
      twitterImage: getMeta('meta[name="twitter:image"]'),
      twitterImageAlt: getMeta('meta[name="twitter:image:alt"]'),
      headings,
      missingAltImages,
      links,
      jsonLdRaw
    }
  })
}

function assertHeadingHierarchy(headings: HeadingSummary[], expectedH1Count: number): void {
  const h1s = headings.filter((heading) => heading.level === 1)
  expect(h1s, `Expected exactly ${String(expectedH1Count)} <h1> tag(s)`).toHaveLength(
    expectedH1Count
  )

  let previousLevel = 0
  for (const heading of headings) {
    expect(heading.text.length, `Empty <h${String(heading.level)}> heading found`).toBeGreaterThan(
      0
    )
    if (previousLevel > 0) {
      expect(
        heading.level,
        `Skipped heading level from h${String(previousLevel)} to h${String(heading.level)} ("${heading.text}")`
      ).toBeLessThanOrEqual(previousLevel + 1)
    }
    previousLevel = heading.level
  }
}

function assertCrawlableLinks(links: LinkSummary[]): void {
  for (const link of links) {
    expect(
      link.href.toLowerCase().startsWith('javascript:'),
      `Non-crawlable javascript: link found ("${link.accessibleName}")`
    ).toBe(false)
    expect(
      link.accessibleName.length,
      `Link to "${link.href}" is missing descriptive text or aria-label`
    ).toBeGreaterThan(0)
    expect(
      GENERIC_LINK_TEXTS.has(link.accessibleName.toLowerCase()),
      `Generic non-descriptive anchor text "${link.accessibleName}" on "${link.href}"`
    ).toBe(false)
  }
}

function assertJsonLdSchemas(jsonLdRaw: string[], expectedSchemaTypes: string[]): void {
  expect(jsonLdRaw.length, 'Expected at least one JSON-LD script block').toBeGreaterThan(0)
  const foundTypes: string[] = []

  for (const raw of jsonLdRaw) {
    expect(raw, 'JSON-LD must not reference robots-disallowed /api/ paths').not.toContain('/api/')
    const parsed: unknown = JSON.parse(raw)
    expect(isRecord(parsed) ? parsed['@context'] : null).toBe('https://schema.org')
    for (const node of collectGraphNodes(parsed)) {
      const nodeType = node['@type']
      if (typeof nodeType === 'string') {
        foundTypes.push(nodeType)
      }
      if (nodeType === 'BreadcrumbList' && Array.isArray(node.itemListElement)) {
        const firstCrumb = node.itemListElement[0] as Record<string, unknown> | undefined
        expect(firstCrumb?.position, 'BreadcrumbList must start at position 1').toBe(1)
        const firstItemUrl = typeof firstCrumb?.item === 'string' ? firstCrumb.item : ''
        expect(firstItemUrl).toMatch(/\/$/)
      }
    }
  }

  for (const schemaType of expectedSchemaTypes) {
    expect(foundTypes).toContain(schemaType)
  }
}

function assertSocialTags(snapshot: PageSeoSnapshot, options: SeoPageExpectation): void {
  const description = snapshot.description ?? ''
  const expectedLocale = snapshot.lang === 'ar' ? 'ar_DZ' : 'en_US'
  const expectedAltLocale = snapshot.lang === 'ar' ? 'en_US' : 'ar_DZ'
  const expectedOgImageSuffix = snapshot.lang === 'ar' ? '/og-image-ar.png' : '/og-image.png'

  expect(snapshot.ogSiteName).toBe('PhDDZ')
  expect(snapshot.ogLocale).toBe(expectedLocale)
  expect(snapshot.ogLocaleAlternate).toBe(expectedAltLocale)
  expect(snapshot.ogTitle).toBe(snapshot.title)
  expect(snapshot.ogDescription).toBe(description)
  expect(snapshot.ogUrl).toBe(options.canonicalUrl)
  expect(snapshot.ogImage).toMatch(/^https?:\/\//)
  expect(snapshot.ogImage?.endsWith(expectedOgImageSuffix)).toBe(true)
  expect(snapshot.ogImageWidth).toBe('1200')
  expect(snapshot.ogImageHeight).toBe('630')
  expect(snapshot.ogImageType).toBe('image/png')
  expect((snapshot.ogImageAlt ?? '').length).toBeGreaterThan(10)
  expect(snapshot.ogType).toBe(options.ogType)

  if (options.ogType === 'article') {
    expect(snapshot.articlePublishedTime).toBeTruthy()
    expect(snapshot.articleModifiedTime).toBeTruthy()
  }

  expect(snapshot.twitterCard).toBe('summary_large_image')
  expect(snapshot.twitterTitle).toBe(snapshot.title)
  expect(snapshot.twitterDescription).toBe(description)
  expect(snapshot.twitterImage).toBe(snapshot.ogImage)
  expect(snapshot.twitterImageAlt).toBe(snapshot.ogImageAlt)
}

function assertCanonicalAndPagination(
  snapshot: PageSeoSnapshot,
  options: SeoPageExpectation
): void {
  if (options.canonicalUrl === null) {
    expect(snapshot.canonicalCount, '404 pages must not emit rel="canonical"').toBe(0)
  } else {
    expect(snapshot.canonicalCount, 'Expected exactly one canonical link').toBe(1)
    expect(snapshot.canonical).toBe(options.canonicalUrl)
    expect(snapshot.canonical).toMatch(/^https?:\/\//)
  }

  if (options.expectedPrevUrl !== undefined) {
    expect(snapshot.prevLink).toBe(options.expectedPrevUrl)
  }
  if (options.expectedNextUrl !== undefined) {
    expect(snapshot.nextLink).toBe(options.expectedNextUrl)
  }
}

export async function expectValidSeoPage(
  page: Page,
  options: SeoPageExpectation
): Promise<PageSeoSnapshot> {
  const snapshot = await readPageSeoSnapshot(page)

  expect(snapshot.lang, 'Missing <html lang> attribute').toMatch(/^[a-z]{2}(-[A-Z]{2})?$/)
  expect(snapshot.hasUtf8Charset, 'Missing <meta charset="UTF-8">').toBe(true)
  expect(snapshot.viewport).toContain('width=device-width')
  expect(snapshot.generatorCount, 'Framework generator meta tag should be omitted').toBe(0)
  expect(snapshot.hasFaviconIco, 'Missing /favicon.ico link').toBe(true)
  expect(snapshot.hasFaviconSvg, 'Missing /favicon.svg link').toBe(true)
  expect(snapshot.hasAppleTouchIcon, 'Missing /apple-touch-icon.png link').toBe(true)
  expect(snapshot.hasManifest, 'Missing /site.webmanifest link').toBe(true)

  expect(snapshot.titleCount, 'Expected exactly one <title> tag').toBe(1)
  expect(snapshot.title.length, 'Page title should be 10 to 70 chars').toBeGreaterThanOrEqual(10)
  expect(snapshot.title.length, 'Page title should be 10 to 70 chars').toBeLessThanOrEqual(70)

  expect(snapshot.descriptionCount, 'Expected exactly one meta description').toBe(1)
  const description = snapshot.description ?? ''
  expect(description.length, 'Meta description should be 40 to 160 chars').toBeGreaterThanOrEqual(
    40
  )
  expect(description.length, 'Meta description should be 40 to 160 chars').toBeLessThanOrEqual(160)

  const robotsPolicy = options.robotsPolicy ?? 'index'
  expect(snapshot.robots).toBe(EXPECTED_ROBOTS[robotsPolicy])

  assertCanonicalAndPagination(snapshot, options)
  assertSocialTags(snapshot, options)
  assertHeadingHierarchy(snapshot.headings, options.expectedH1Count ?? 1)
  expect(snapshot.missingAltImages, 'Images missing alt text').toEqual([])
  assertCrawlableLinks(snapshot.links)

  if (options.expectedSchemaTypes && options.expectedSchemaTypes.length > 0) {
    assertJsonLdSchemas(snapshot.jsonLdRaw, options.expectedSchemaTypes)
  }

  return snapshot
}

export async function expectSsrHtmlContains(
  request: APIRequestContext,
  url: string,
  snippets: string[],
  headers?: Record<string, string>
): Promise<void> {
  const response = await request.get(url, headers ? { headers } : undefined)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('text/html')
  expect(response.headers().vary?.toLowerCase()).toContain('cookie')

  const html = await response.text()
  for (const snippet of snippets) {
    expect(html, `Expected SSR HTML of ${url} to include "${snippet}"`).toContain(snippet)
  }
}
