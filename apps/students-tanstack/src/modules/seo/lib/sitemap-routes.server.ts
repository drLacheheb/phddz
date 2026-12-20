import {
  MAX_PAGE_SIZE,
  type PublicCoursePackListResponseDto,
  type PublicExamListResponseDto,
  type PublicMaterialSummaryDto
} from 'contracts'
import type { H3Event } from 'nitro'
import { defineCachedHandler } from 'nitro/cache'
import { assertMethod } from 'nitro/h3'

import { getSiteBaseUrl } from '@/lib/api'
import {
  loadPublicCoursesServer,
  loadPublicExamsServer,
  loadPublicMaterialsServer
} from '@/lib/api.server'
import { EMPTY_COURSE_FILTERS } from '@/modules/courses/lib/courses'
import { EMPTY_ARCHIVE_FILTERS } from '@/modules/exams/lib/exams'
import {
  buildCoreSitemapEntries,
  buildCourseSitemapEntries,
  buildExamSitemapEntries,
  buildMaterialSitemapEntries,
  buildSitemapIndexEntries,
  collectApiPageRange,
  getApiPageRangeForShard,
  latestTimestamp,
  type ParsedSitemapShard,
  parseSitemapShardParam,
  renderSitemapIndexXml,
  renderUrlSetXml,
  shouldUseSitemapIndex,
  SITEMAP_SHARD_SIZE
} from '@/modules/seo/lib/sitemap'

const SITEMAP_MAX_AGE_SECONDS = 3600
const SITEMAP_STALE_SECONDS = 86_400
const XML_CONTENT_TYPE = 'application/xml; charset=utf-8'

function xmlResponse(xml: string): Response {
  return new Response(xml, {
    headers: { 'Content-Type': XML_CONTENT_TYPE }
  })
}

function notFoundShardResponse(): Response {
  return new Response('Sitemap shard not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  })
}

async function loadSitemapMaterials() {
  const { items, totalMaterials } = await loadPublicMaterialsServer()
  if (items.length !== totalMaterials) {
    throw new Error('Incomplete sitemap materials')
  }
  return items
}

async function collectFullCatalogEntries(
  siteUrl: string,
  initial: {
    firstExams: PublicExamListResponseDto
    firstCourses: PublicCoursePackListResponseDto
    materials: PublicMaterialSummaryDto[]
  }
) {
  const { firstExams, firstCourses, materials } = initial
  const [remainingExams, remainingCourses] = await Promise.all([
    collectApiPageRange(
      { firstApiPage: 2, lastApiPage: firstExams.pagination.totalPages },
      (page) => loadPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page }, MAX_PAGE_SIZE)
    ),
    collectApiPageRange(
      { firstApiPage: 2, lastApiPage: firstCourses.pagination.totalPages },
      (page) => loadPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page }, MAX_PAGE_SIZE)
    )
  ])

  const allExams = [...firstExams.items, ...remainingExams]
  const allCourses = [...firstCourses.items, ...remainingCourses]
  if (
    allExams.length !== firstExams.pagination.totalItems ||
    allCourses.length !== firstCourses.pagination.totalItems
  ) {
    throw new Error('Incomplete sitemap catalog')
  }
  return [
    ...buildCoreSitemapEntries(siteUrl, {
      home: latestTimestamp([...allExams, ...allCourses]),
      exams: latestTimestamp(allExams),
      courses: latestTimestamp(allCourses),
      materials: latestTimestamp(materials)
    }),
    ...buildExamSitemapEntries(siteUrl, allExams),
    ...buildCourseSitemapEntries(siteUrl, allCourses),
    ...buildMaterialSitemapEntries(siteUrl, materials)
  ]
}

function buildSitemapCounts(
  firstExams: PublicExamListResponseDto,
  firstCourses: PublicCoursePackListResponseDto,
  materials: PublicMaterialSummaryDto[]
) {
  return {
    examCount: firstExams.pagination.totalItems,
    courseCount: firstCourses.pagination.totalItems,
    materialCount: materials.length,
    latestExamMod: latestTimestamp(firstExams.items),
    latestCourseMod: latestTimestamp(firstCourses.items),
    latestMaterialMod: latestTimestamp(materials)
  }
}

async function computeRootSitemapResponse(siteUrl: string): Promise<Response> {
  const [firstExams, firstCourses, materials] = await Promise.all([
    loadPublicExamsServer(EMPTY_ARCHIVE_FILTERS, MAX_PAGE_SIZE),
    loadPublicCoursesServer(EMPTY_COURSE_FILTERS, MAX_PAGE_SIZE),
    loadSitemapMaterials()
  ])
  const counts = buildSitemapCounts(firstExams, firstCourses, materials)
  const xml = shouldUseSitemapIndex(counts, SITEMAP_SHARD_SIZE)
    ? renderSitemapIndexXml(buildSitemapIndexEntries(siteUrl, counts, SITEMAP_SHARD_SIZE))
    : renderUrlSetXml(
        await collectFullCatalogEntries(siteUrl, { firstExams, firstCourses, materials })
      )

  return xmlResponse(xml)
}

async function computeCoreShardResponse(siteUrl: string): Promise<Response> {
  const [firstExams, firstCourses, materials] = await Promise.all([
    loadPublicExamsServer(EMPTY_ARCHIVE_FILTERS, 1),
    loadPublicCoursesServer(EMPTY_COURSE_FILTERS, 1),
    loadSitemapMaterials()
  ])
  const exams = firstExams.items
  const courses = firstCourses.items
  const xml = renderUrlSetXml(
    buildCoreSitemapEntries(siteUrl, {
      home: latestTimestamp([...exams, ...courses]),
      exams: latestTimestamp(exams),
      courses: latestTimestamp(courses),
      materials: latestTimestamp(materials)
    })
  )
  return xmlResponse(xml)
}

async function computeShardResponse(
  siteUrl: string,
  parsed: ParsedSitemapShard
): Promise<Response> {
  if (parsed.kind === 'core') {
    return computeCoreShardResponse(siteUrl)
  }
  if (parsed.kind === 'exams') {
    const range = getApiPageRangeForShard(parsed.shardPage, SITEMAP_SHARD_SIZE, MAX_PAGE_SIZE)
    const items = await collectApiPageRange(range, (page) =>
      loadPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page }, MAX_PAGE_SIZE)
    )
    return items.length > 0
      ? xmlResponse(renderUrlSetXml(buildExamSitemapEntries(siteUrl, items)))
      : notFoundShardResponse()
  }
  if (parsed.kind === 'courses') {
    const range = getApiPageRangeForShard(parsed.shardPage, SITEMAP_SHARD_SIZE, MAX_PAGE_SIZE)
    const items = await collectApiPageRange(range, (page) =>
      loadPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page }, MAX_PAGE_SIZE)
    )
    return items.length > 0
      ? xmlResponse(renderUrlSetXml(buildCourseSitemapEntries(siteUrl, items)))
      : notFoundShardResponse()
  }
  const materials = await loadSitemapMaterials()
  const start = (parsed.shardPage - 1) * SITEMAP_SHARD_SIZE
  const slice = materials.slice(start, start + SITEMAP_SHARD_SIZE)
  return slice.length > 0
    ? xmlResponse(renderUrlSetXml(buildMaterialSitemapEntries(siteUrl, slice)))
    : notFoundShardResponse()
}

function resolveEventUrl(event: { url?: URL | undefined; req: { url: string } }): URL {
  return event.url ?? new URL(event.req.url)
}

function resolveSitemapCacheKey(
  event: { url?: URL | undefined; req: { url: string } },
  withPath: boolean
): string {
  const parsed = resolveEventUrl(event)
  const siteUrl = getSiteBaseUrl(parsed)
  return withPath ? `${siteUrl}${parsed.pathname}` : siteUrl
}

const cachedRootSitemap = defineCachedHandler(
  (event) => computeRootSitemapResponse(getSiteBaseUrl(resolveEventUrl(event))),
  {
    name: 'sitemap-root',
    maxAge: SITEMAP_MAX_AGE_SECONDS,
    staleMaxAge: SITEMAP_STALE_SECONDS,
    swr: true,
    getKey: (event) => resolveSitemapCacheKey(event, false)
  }
)

const cachedShardSitemap = defineCachedHandler(
  (event) => {
    const parsed = parseSitemapShardParam(event.context.params?.shard)
    if (!parsed) {
      return notFoundShardResponse()
    }
    return computeShardResponse(getSiteBaseUrl(resolveEventUrl(event)), parsed)
  },
  {
    name: 'sitemap-shard',
    maxAge: SITEMAP_MAX_AGE_SECONDS,
    staleMaxAge: SITEMAP_STALE_SECONDS,
    swr: true,
    getKey: (event) => resolveSitemapCacheKey(event, true)
  }
)

function clearEventCacheHeaders(event: H3Event): void {
  event.res.headers.delete('etag')
  event.res.headers.delete('last-modified')
  event.res.headers.set('cache-control', 'no-store')
}

async function unwrapCachedSitemapResponse(
  event: H3Event,
  cachedHandler: (event: H3Event) => unknown
): Promise<Response> {
  let response: Response
  try {
    response = (await cachedHandler(event)) as Response
  } catch (error) {
    // A failed read must never be cached as an empty catalog or a missing shard.
    console.error('Sitemap unavailable', error)
    clearEventCacheHeaders(event)
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Cache-Control': 'no-store' }
    })
  }
  if (response.status >= 400) {
    clearEventCacheHeaders(event)
    const headers = new Headers(response.headers)
    headers.delete('etag')
    headers.delete('last-modified')
    headers.set('Cache-Control', 'no-store')
    return new Response(await response.text(), { status: response.status, headers })
  }
  return response
}

export function handleSitemapRequest(event: H3Event): Promise<Response> {
  assertMethod(event, 'GET', true)
  return unwrapCachedSitemapResponse(event, cachedRootSitemap)
}

export function handleSitemapShardRequest(event: H3Event): Promise<Response> {
  assertMethod(event, 'GET', true)
  if (!parseSitemapShardParam(event.context.params?.shard)) {
    return Promise.resolve(notFoundShardResponse())
  }
  return unwrapCachedSitemapResponse(event, cachedShardSitemap)
}
