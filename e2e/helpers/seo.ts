import { type APIRequestContext, expect, type Page } from '@playwright/test'

export interface SeoPageExpectation {
  canonicalUrl: string
  ogType: 'website' | 'article'
  expectNoIndex?: boolean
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
  canonicalCount: number
  canonical: string | null
  robots: string | null
  viewport: string | null
  ogSiteName: string | null
  ogTitle: string | null
  ogDescription: string | null
  ogUrl: string | null
  ogImage: string | null
  ogType: string | null
  twitterCard: string | null
  twitterTitle: string | null
  twitterDescription: string | null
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function collectSchemaTypes(parsed: unknown): string[] {
  if (!isRecord(parsed)) {
    return []
  }

  const types: string[] = []
  if (typeof parsed['@type'] === 'string') {
    types.push(parsed['@type'])
  }

  const graph = parsed['@graph']
  if (Array.isArray(graph)) {
    for (const node of graph) {
      if (isRecord(node) && typeof node['@type'] === 'string') {
        types.push(node['@type'])
      }
    }
  }

  return types
}

async function readPageSeoSnapshot(page: Page): Promise<PageSeoSnapshot> {
  return page.evaluate(() => {
    const getMeta = (selector: string): string | null =>
      document.querySelector(selector)?.getAttribute('content') ?? null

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
      canonicalCount: document.querySelectorAll('link[rel="canonical"]').length,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
      robots: getMeta('meta[name="robots"]'),
      viewport: getMeta('meta[name="viewport"]'),
      ogSiteName: getMeta('meta[property="og:site_name"]'),
      ogTitle: getMeta('meta[property="og:title"]'),
      ogDescription: getMeta('meta[property="og:description"]'),
      ogUrl: getMeta('meta[property="og:url"]'),
      ogImage: getMeta('meta[property="og:image"]'),
      ogType: getMeta('meta[property="og:type"]'),
      twitterCard: getMeta('meta[name="twitter:card"]'),
      twitterTitle: getMeta('meta[name="twitter:title"]'),
      twitterDescription: getMeta('meta[name="twitter:description"]'),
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
    const parsed: unknown = JSON.parse(raw)
    expect(isRecord(parsed) ? parsed['@context'] : null).toBe('https://schema.org')
    foundTypes.push(...collectSchemaTypes(parsed))
  }

  for (const schemaType of expectedSchemaTypes) {
    expect(foundTypes).toContain(schemaType)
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

  expect(snapshot.titleCount, 'Expected exactly one <title> tag').toBe(1)
  expect(snapshot.title.length, 'Page title should be 10 to 90 chars').toBeGreaterThanOrEqual(10)
  expect(snapshot.title.length, 'Page title should be 10 to 90 chars').toBeLessThanOrEqual(90)

  expect(snapshot.descriptionCount, 'Expected exactly one meta description').toBe(1)
  const description = snapshot.description ?? ''
  expect(description.length, 'Meta description should be 40 to 165 chars').toBeGreaterThanOrEqual(
    40
  )
  expect(description.length, 'Meta description should be 40 to 165 chars').toBeLessThanOrEqual(165)

  expect(snapshot.canonicalCount, 'Expected exactly one canonical link').toBe(1)
  expect(snapshot.canonical).toBe(options.canonicalUrl)
  expect(snapshot.canonical).toMatch(/^https?:\/\//)

  expect(snapshot.ogSiteName).toBe('PhDDZ')
  expect(snapshot.ogTitle).toBe(snapshot.title)
  expect(snapshot.ogDescription).toBe(description)
  expect(snapshot.ogUrl).toBe(options.canonicalUrl)
  expect(snapshot.ogImage).toMatch(/^https?:\/\//)
  expect(snapshot.ogType).toBe(options.ogType)
  expect(snapshot.twitterCard).toBe('summary')
  expect(snapshot.twitterTitle).toBe(snapshot.title)
  expect(snapshot.twitterDescription).toBe(description)

  if (options.expectNoIndex) {
    expect(snapshot.robots).toContain('noindex')
  } else {
    expect(snapshot.robots).toBeNull()
  }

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
  snippets: string[]
): Promise<void> {
  const response = await request.get(url)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('text/html')

  const html = await response.text()
  for (const snippet of snippets) {
    expect(html, `Expected SSR HTML of ${url} to include "${snippet}"`).toContain(snippet)
  }
}
