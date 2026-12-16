import type { APIRoute } from 'astro'
import {
  type CoursePackDto,
  type ExamPaperDto,
  getCoursePackDetailPath,
  getExamDetailPath,
  MAX_PAGE_SIZE,
  type PaginationMetaDto,
  type PublicMaterialSummaryDto
} from 'contracts'

import {
  fetchPublicCoursesServer,
  fetchPublicExamsServer,
  fetchPublicMaterialsServer,
  getSiteBaseUrl
} from '../lib/api'
import { EMPTY_COURSE_FILTERS } from '../lib/courses'
import { EMPTY_ARCHIVE_FILTERS } from '../lib/exams'

interface SitemapEntry {
  loc: string
  lastmod?: string | undefined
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

function latestTimestamp(items: { updatedAt: string }[]): string | undefined {
  return items
    .map((item) => item.updatedAt)
    .sort()
    .at(-1)
}

function buildSitemapEntries(
  siteUrl: string,
  collections: {
    exams: ExamPaperDto[]
    coursePacks: CoursePackDto[]
    materials: PublicMaterialSummaryDto[]
  }
): SitemapEntry[] {
  const { exams, coursePacks, materials } = collections
  const homeLastMod = latestTimestamp([...exams, ...coursePacks])
  return [
    { loc: `${siteUrl}/`, lastmod: homeLastMod },
    { loc: `${siteUrl}/exams`, lastmod: latestTimestamp(exams) },
    { loc: `${siteUrl}/courses`, lastmod: latestTimestamp(coursePacks) },
    { loc: `${siteUrl}/materials`, lastmod: latestTimestamp(materials) },
    { loc: `${siteUrl}/contribute` },
    ...exams.map((exam) => ({
      loc: `${siteUrl}${getExamDetailPath(exam)}`,
      lastmod: exam.updatedAt
    })),
    ...coursePacks.map((pack) => ({
      loc: `${siteUrl}${getCoursePackDetailPath(pack)}`,
      lastmod: pack.updatedAt
    })),
    ...materials.map((material) => ({
      loc: `${siteUrl}/materials/${encodeURIComponent(material.slug)}`,
      lastmod: material.updatedAt
    }))
  ]
}

async function collectAllPages<T>(
  fetchPage: (page: number) => Promise<{ items: T[]; pagination: PaginationMetaDto } | null>
): Promise<T[]> {
  const collected: T[] = []
  let page = 1
  for (;;) {
    const result = await fetchPage(page)
    if (!result) {
      break
    }
    collected.push(...result.items)
    if (!result.pagination.hasNextPage) {
      break
    }
    page += 1
  }
  return collected
}

export const GET: APIRoute = async ({ url }) => {
  const siteUrl = getSiteBaseUrl(url)
  const [exams, coursePacks, materialsRes] = await Promise.all([
    collectAllPages((page) =>
      fetchPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page }, MAX_PAGE_SIZE)
    ),
    collectAllPages((page) =>
      fetchPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page }, MAX_PAGE_SIZE)
    ),
    fetchPublicMaterialsServer()
  ])
  const entries = buildSitemapEntries(siteUrl, {
    exams,
    coursePacks,
    materials: materialsRes?.items ?? []
  })

  const urlsXml = entries.map(renderUrlEntry).join('\n')
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=300, stale-while-revalidate=3600'
    }
  })
}
