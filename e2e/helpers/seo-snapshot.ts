import type { Page } from '@playwright/test'

export interface HeadingSummary {
  level: number
  text: string
}

export interface LinkSummary {
  href: string
  accessibleName: string
}

export interface PageSeoSnapshot {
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

function readContent() {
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

  const jsonLdRaw = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
    (el) => el.textContent.trim()
  )

  return { headings, missingAltImages, links, jsonLdRaw }
}

function readSocialTags() {
  const getMeta = (selector: string): string | null =>
    document.querySelector(selector)?.getAttribute('content') ?? null

  return {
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
    twitterImageAlt: getMeta('meta[name="twitter:image:alt"]')
  }
}

function readMetadata() {
  const getMeta = (selector: string): string | null =>
    document.querySelector(selector)?.getAttribute('content') ?? null
  const getLinkHref = (selector: string): string | null =>
    document.querySelector(selector)?.getAttribute('href') ?? null

  const charsetMeta = document.querySelector('meta[charset]')
  const hasUtf8Charset = (charsetMeta?.getAttribute('charset') ?? '').toLowerCase() === 'utf-8'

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
      document.querySelector('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]') !== null,
    hasManifest: document.querySelector('link[rel="manifest"][href="/site.webmanifest"]') !== null,
    robots: getMeta('meta[name="robots"]'),
    viewport: getMeta('meta[name="viewport"]')
  }
}

export async function readPageSeoSnapshot(page: Page): Promise<PageSeoSnapshot> {
  const metadata = await page.evaluate(readMetadata)
  const social = await page.evaluate(readSocialTags)
  const content = await page.evaluate(readContent)
  return { ...metadata, ...social, ...content }
}
