import {
  type CoursePackDto,
  type ExamPaperDto,
  getCoursePackDetailPath,
  getExamDetailPath,
  MAX_PAGE_SIZE,
  type PaginationMetaDto,
  type PublicMaterialSummaryDto
} from 'contracts'

export const SITEMAP_SHARD_SIZE = 5000
export const SITEMAP_CACHE_CONTROL =
  'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'

const CORE_PAGE_COUNT = 5
const MAX_SHARD_PAGE = 10_000
const PAGE_FETCH_CONCURRENCY = 5

export interface SitemapUrlEntry {
  loc: string
  lastmod?: string | undefined
}

export interface SitemapIndexEntry {
  loc: string
  lastmod?: string | undefined
}

export interface SitemapIndexCounts {
  examCount: number
  courseCount: number
  materialCount: number
  latestExamMod?: string | undefined
  latestCourseMod?: string | undefined
  latestMaterialMod?: string | undefined
}

export type ParsedSitemapShard =
  { kind: 'core' } | { kind: 'exams' | 'courses' | 'materials'; shardPage: number }

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}

export function latestTimestamp(items: readonly { updatedAt: string }[]): string | undefined {
  return items
    .map((item) => item.updatedAt)
    .sort()
    .at(-1)
}

function renderUrlEntry(entry: SitemapUrlEntry): string {
  const locLine = `    <loc>${escapeXml(entry.loc)}</loc>`
  if (!entry.lastmod) {
    return `  <url>\n${locLine}\n  </url>`
  }
  return `  <url>\n${locLine}\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n  </url>`
}

function renderSitemapEntry(entry: SitemapIndexEntry): string {
  const locLine = `    <loc>${escapeXml(entry.loc)}</loc>`
  if (!entry.lastmod) {
    return `  <sitemap>\n${locLine}\n  </sitemap>`
  }
  return `  <sitemap>\n${locLine}\n    <lastmod>${escapeXml(entry.lastmod)}</lastmod>\n  </sitemap>`
}

export function renderUrlSetXml(entries: readonly SitemapUrlEntry[]): string {
  const urlsXml = entries.map(renderUrlEntry).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`
}

export function renderSitemapIndexXml(sitemaps: readonly SitemapIndexEntry[]): string {
  const entriesXml = sitemaps.map(renderSitemapEntry).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entriesXml}\n</sitemapindex>\n`
}

export function buildCoreSitemapEntries(
  siteUrl: string,
  lastmods: {
    home?: string | undefined
    exams?: string | undefined
    courses?: string | undefined
    materials?: string | undefined
  } = {}
): SitemapUrlEntry[] {
  return [
    { loc: `${siteUrl}/`, lastmod: lastmods.home },
    { loc: `${siteUrl}/exams`, lastmod: lastmods.exams },
    { loc: `${siteUrl}/courses`, lastmod: lastmods.courses },
    { loc: `${siteUrl}/materials`, lastmod: lastmods.materials },
    { loc: `${siteUrl}/contribute` }
  ]
}

export function buildExamSitemapEntries(
  siteUrl: string,
  exams: readonly ExamPaperDto[]
): SitemapUrlEntry[] {
  return exams.map((exam) => ({
    loc: `${siteUrl}${getExamDetailPath(exam)}`,
    lastmod: exam.updatedAt
  }))
}

export function buildCourseSitemapEntries(
  siteUrl: string,
  packs: readonly CoursePackDto[]
): SitemapUrlEntry[] {
  return packs.map((pack) => ({
    loc: `${siteUrl}${getCoursePackDetailPath(pack)}`,
    lastmod: pack.updatedAt
  }))
}

export function buildMaterialSitemapEntries(
  siteUrl: string,
  materials: readonly PublicMaterialSummaryDto[]
): SitemapUrlEntry[] {
  return materials.map((material) => ({
    loc: `${siteUrl}/materials/${encodeURIComponent(material.slug)}`,
    lastmod: material.updatedAt
  }))
}

export function shouldUseSitemapIndex(
  counts: Pick<SitemapIndexCounts, 'examCount' | 'courseCount' | 'materialCount'>,
  shardSize = SITEMAP_SHARD_SIZE
): boolean {
  return CORE_PAGE_COUNT + counts.examCount + counts.courseCount + counts.materialCount > shardSize
}

function appendKindShards(
  context: { entries: SitemapIndexEntry[]; siteUrl: string; shardSize: number },
  spec: { kind: 'exams' | 'courses' | 'materials'; count: number; lastmod?: string | undefined }
): void {
  const shardCount = Math.ceil(spec.count / context.shardSize)
  for (let page = 1; page <= shardCount; page += 1) {
    context.entries.push({
      loc: `${context.siteUrl}/sitemaps/${spec.kind}-${String(page)}.xml`,
      lastmod: spec.lastmod
    })
  }
}

export function buildSitemapIndexEntries(
  siteUrl: string,
  counts: SitemapIndexCounts,
  shardSize = SITEMAP_SHARD_SIZE
): SitemapIndexEntry[] {
  const homeMod = [counts.latestExamMod, counts.latestCourseMod]
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1)

  const entries: SitemapIndexEntry[] = [{ loc: `${siteUrl}/sitemaps/core.xml`, lastmod: homeMod }]
  const context = { entries, siteUrl, shardSize }
  appendKindShards(context, {
    kind: 'exams',
    count: counts.examCount,
    lastmod: counts.latestExamMod
  })
  appendKindShards(context, {
    kind: 'courses',
    count: counts.courseCount,
    lastmod: counts.latestCourseMod
  })
  appendKindShards(context, {
    kind: 'materials',
    count: counts.materialCount,
    lastmod: counts.latestMaterialMod
  })
  return entries
}

export function parseSitemapShardParam(rawParam: string | undefined): ParsedSitemapShard | null {
  if (!rawParam) {
    return null
  }
  const normalized = rawParam.endsWith('.xml') ? rawParam.slice(0, -4) : rawParam
  if (normalized === 'core') {
    return { kind: 'core' }
  }
  const match = /^(exams|courses|materials)-([1-9]\d*)$/.exec(normalized)
  if (!match) {
    return null
  }
  const kind = match[1] as 'exams' | 'courses' | 'materials'
  const shardPage = Number(match[2])
  if (!Number.isSafeInteger(shardPage) || shardPage > MAX_SHARD_PAGE) {
    return null
  }
  return { kind, shardPage }
}

export function getApiPageRangeForShard(
  shardPage: number,
  shardSize = SITEMAP_SHARD_SIZE,
  apiPageSize = MAX_PAGE_SIZE
): { firstApiPage: number; lastApiPage: number } {
  const pagesPerShard = Math.max(1, Math.floor(shardSize / apiPageSize))
  const firstApiPage = (shardPage - 1) * pagesPerShard + 1
  return {
    firstApiPage,
    lastApiPage: shardPage * pagesPerShard
  }
}

export async function collectApiPageRange<T>(
  range: { firstApiPage: number; lastApiPage: number },
  fetchPage: (page: number) => Promise<{ items: T[]; pagination: PaginationMetaDto } | null>
): Promise<T[]> {
  const collected: T[] = []
  for (
    let start = range.firstApiPage;
    start <= range.lastApiPage;
    start += PAGE_FETCH_CONCURRENCY
  ) {
    const end = Math.min(range.lastApiPage, start + PAGE_FETCH_CONCURRENCY - 1)
    const batchPages: number[] = []
    for (let page = start; page <= end; page += 1) {
      batchPages.push(page)
    }
    const results = await Promise.all(batchPages.map((page) => fetchPage(page)))
    let reachedEnd = false
    for (const result of results) {
      if (!result) {
        reachedEnd = true
        break
      }
      collected.push(...result.items)
      if (!result.pagination.hasNextPage) {
        reachedEnd = true
        break
      }
    }
    if (reachedEnd) {
      break
    }
  }
  return collected
}

export function buildSitemapXmlResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': SITEMAP_CACHE_CONTROL
    }
  })
}
