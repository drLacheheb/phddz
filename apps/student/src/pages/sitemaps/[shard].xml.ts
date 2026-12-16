import type { APIRoute } from 'astro'
import { MAX_PAGE_SIZE } from 'contracts'

import {
  fetchPublicCoursesServer,
  fetchPublicExamsServer,
  fetchPublicMaterialsServer,
  getSiteBaseUrl
} from '../../lib/api'
import { EMPTY_COURSE_FILTERS } from '../../lib/courses'
import { EMPTY_ARCHIVE_FILTERS } from '../../lib/exams'
import {
  buildCoreSitemapEntries,
  buildCourseSitemapEntries,
  buildExamSitemapEntries,
  buildMaterialSitemapEntries,
  buildSitemapXmlResponse,
  collectApiPageRange,
  getApiPageRangeForShard,
  latestTimestamp,
  parseSitemapShardParam,
  renderUrlSetXml,
  SITEMAP_SHARD_SIZE
} from '../../lib/sitemap'

function notFoundResponse(): Response {
  return new Response('Sitemap shard not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }
  })
}

async function renderCoreShard(siteUrl: string): Promise<Response> {
  const [firstExams, firstCourses, materialsRes] = await Promise.all([
    fetchPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page: 1 }, 1),
    fetchPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page: 1 }, 1),
    fetchPublicMaterialsServer()
  ])
  const exams = firstExams?.items ?? []
  const courses = firstCourses?.items ?? []
  const materials = materialsRes?.items ?? []
  const entries = buildCoreSitemapEntries(siteUrl, {
    home: latestTimestamp([...exams, ...courses]),
    exams: latestTimestamp(exams),
    courses: latestTimestamp(courses),
    materials: latestTimestamp(materials)
  })
  return buildSitemapXmlResponse(renderUrlSetXml(entries))
}

async function renderExamsShard(siteUrl: string, shardPage: number): Promise<Response> {
  const range = getApiPageRangeForShard(shardPage, SITEMAP_SHARD_SIZE, MAX_PAGE_SIZE)
  const items = await collectApiPageRange(range, (page) =>
    fetchPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page }, MAX_PAGE_SIZE)
  )
  if (items.length === 0) {
    return notFoundResponse()
  }
  return buildSitemapXmlResponse(renderUrlSetXml(buildExamSitemapEntries(siteUrl, items)))
}

async function renderCoursesShard(siteUrl: string, shardPage: number): Promise<Response> {
  const range = getApiPageRangeForShard(shardPage, SITEMAP_SHARD_SIZE, MAX_PAGE_SIZE)
  const items = await collectApiPageRange(range, (page) =>
    fetchPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page }, MAX_PAGE_SIZE)
  )
  if (items.length === 0) {
    return notFoundResponse()
  }
  return buildSitemapXmlResponse(renderUrlSetXml(buildCourseSitemapEntries(siteUrl, items)))
}

async function renderMaterialsShard(siteUrl: string, shardPage: number): Promise<Response> {
  const materialsRes = await fetchPublicMaterialsServer()
  const materials = materialsRes?.items ?? []
  const start = (shardPage - 1) * SITEMAP_SHARD_SIZE
  const slice = materials.slice(start, start + SITEMAP_SHARD_SIZE)
  if (slice.length === 0) {
    return notFoundResponse()
  }
  return buildSitemapXmlResponse(renderUrlSetXml(buildMaterialSitemapEntries(siteUrl, slice)))
}

export const GET: APIRoute = ({ params, url }) => {
  const parsed = parseSitemapShardParam(params.shard)
  if (!parsed) {
    return notFoundResponse()
  }
  const siteUrl = getSiteBaseUrl(url)
  if (parsed.kind === 'core') {
    return renderCoreShard(siteUrl)
  }
  if (parsed.kind === 'exams') {
    return renderExamsShard(siteUrl, parsed.shardPage)
  }
  if (parsed.kind === 'courses') {
    return renderCoursesShard(siteUrl, parsed.shardPage)
  }
  return renderMaterialsShard(siteUrl, parsed.shardPage)
}
