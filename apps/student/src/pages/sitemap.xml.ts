import type { APIRoute } from 'astro'
import {
  MAX_PAGE_SIZE,
  type PublicCoursePackListResponseDto,
  type PublicExamListResponseDto,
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
import {
  buildCoreSitemapEntries,
  buildCourseSitemapEntries,
  buildExamSitemapEntries,
  buildMaterialSitemapEntries,
  buildSitemapIndexEntries,
  buildSitemapXmlResponse,
  collectApiPageRange,
  latestTimestamp,
  renderSitemapIndexXml,
  renderUrlSetXml,
  shouldUseSitemapIndex,
  SITEMAP_SHARD_SIZE
} from '../lib/sitemap'

async function collectFullCatalogEntries(
  siteUrl: string,
  initial: {
    firstExams: PublicExamListResponseDto | null
    firstCourses: PublicCoursePackListResponseDto | null
    materials: PublicMaterialSummaryDto[]
  }
) {
  const { firstExams, firstCourses, materials } = initial
  const [remainingExams, remainingCourses] = await Promise.all([
    firstExams?.pagination.hasNextPage
      ? collectApiPageRange(
          { firstApiPage: 2, lastApiPage: firstExams.pagination.totalPages },
          (page) => fetchPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page }, MAX_PAGE_SIZE)
        )
      : Promise.resolve([]),
    firstCourses?.pagination.hasNextPage
      ? collectApiPageRange(
          { firstApiPage: 2, lastApiPage: firstCourses.pagination.totalPages },
          (page) => fetchPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page }, MAX_PAGE_SIZE)
        )
      : Promise.resolve([])
  ])

  const allExams = [...(firstExams?.items ?? []), ...remainingExams]
  const allCourses = [...(firstCourses?.items ?? []), ...remainingCourses]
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
  firstExams: PublicExamListResponseDto | null,
  firstCourses: PublicCoursePackListResponseDto | null,
  materials: PublicMaterialSummaryDto[]
) {
  return {
    examCount: firstExams?.pagination.totalItems ?? 0,
    courseCount: firstCourses?.pagination.totalItems ?? 0,
    materialCount: materials.length,
    latestExamMod: latestTimestamp(firstExams?.items ?? []),
    latestCourseMod: latestTimestamp(firstCourses?.items ?? []),
    latestMaterialMod: latestTimestamp(materials)
  }
}

export const GET: APIRoute = async ({ url }) => {
  const siteUrl = getSiteBaseUrl(url)
  const [firstExams, firstCourses, materialsRes] = await Promise.all([
    fetchPublicExamsServer({ ...EMPTY_ARCHIVE_FILTERS, page: 1 }, MAX_PAGE_SIZE),
    fetchPublicCoursesServer({ ...EMPTY_COURSE_FILTERS, page: 1 }, MAX_PAGE_SIZE),
    fetchPublicMaterialsServer()
  ])

  const materials = materialsRes?.items ?? []
  const counts = buildSitemapCounts(firstExams, firstCourses, materials)

  if (shouldUseSitemapIndex(counts, SITEMAP_SHARD_SIZE)) {
    return buildSitemapXmlResponse(
      renderSitemapIndexXml(buildSitemapIndexEntries(siteUrl, counts, SITEMAP_SHARD_SIZE))
    )
  }

  const entries = await collectFullCatalogEntries(siteUrl, {
    firstExams,
    firstCourses,
    materials
  })
  return buildSitemapXmlResponse(renderUrlSetXml(entries))
}
