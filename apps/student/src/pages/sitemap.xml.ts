import type { APIRoute } from 'astro'

import { fetchPublicExamsServer, getSiteBaseUrl } from '../lib/api'
import { EMPTY_ARCHIVE_FILTERS } from '../lib/exams'

interface SitemapEntry {
  loc: string
  lastmod?: string
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

function renderUrlEntry(entry: SitemapEntry): string {
  const locLine = `    <loc>${escapeXml(entry.loc)}</loc>`
  if (!entry.lastmod) {
    return `  <url>\n${locLine}\n  </url>`
  }
  return `  <url>\n${locLine}\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n  </url>`
}

export const GET: APIRoute = async ({ url }) => {
  const siteUrl = getSiteBaseUrl(url)
  const archive = await fetchPublicExamsServer(EMPTY_ARCHIVE_FILTERS)
  const exams = archive?.items ?? []

  const latestModified = exams
    .map((exam) => exam.updatedAt)
    .sort()
    .at(-1)

  const entries: SitemapEntry[] = [
    { loc: `${siteUrl}/exams`, lastmod: latestModified },
    ...exams.map((exam) => ({
      loc: `${siteUrl}/exams/${encodeURIComponent(exam.id)}`,
      lastmod: exam.updatedAt
    }))
  ]

  const urlsXml = entries.map(renderUrlEntry).join('\n')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8'
    }
  })
}
