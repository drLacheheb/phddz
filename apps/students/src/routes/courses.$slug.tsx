import { createFileRoute, notFound, redirect, stripSearchParams } from '@tanstack/react-router'
import {
  extractPublicResourceId,
  getCoursePackDetailPath,
  getCoursePackSlug
} from 'contracts/client'

import { DEFAULT_COURSE_DETAIL_SEARCH, parseCourseDetailSearch } from '@/lib/route-search'
import { courseDetailQueryOptions } from '@/modules/courses/lib/courses-queries'
import CoursePackDetailView, {
  MissingCoursePackView
} from '@/modules/courses/ui/views/course-pack-detail-view'
import { buildCourseDetailSeo } from '@/modules/seo/lib/seo-detail-pages'
import { buildErrorRouteHead, buildRouteHead } from '@/modules/seo/lib/seo-head'
import { RouteDetailPendingSkeleton } from '@/modules/shell/ui/components/route-pending-skeleton'

export const Route = createFileRoute('/courses/$slug')({
  validateSearch: parseCourseDetailSearch,
  search: {
    middlewares: [stripSearchParams(DEFAULT_COURSE_DETAIL_SEARCH)]
  },
  loader: async ({ context, params }) => {
    const id = extractPublicResourceId(params.slug)
    const pack = id
      ? await context.queryClient.query({ ...courseDetailQueryOptions(id), staleTime: 'static' })
      : null
    if (!pack) {
      throw notFound()
    }
    const expectedSlug = getCoursePackSlug(pack)
    if (params.slug !== expectedSlug) {
      throw redirect({
        to: '/courses/$slug',
        params: { slug: expectedSlug },
        search: true,
        statusCode: 301
      })
    }
    return { pack }
  },
  head: ({ loaderData, match, params }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const { siteUrl, initialLanguage } = match.context
    const pack = loaderData?.pack ?? null
    const canonicalPath = pack
      ? getCoursePackDetailPath(pack)
      : `/courses/${encodeURIComponent(params.slug)}`
    const seo = buildCourseDetailSeo({
      siteUrl,
      language: initialLanguage,
      canonicalPath,
      pack
    })
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: pack ? canonicalPath : null,
      ogType: pack ? 'article' : 'website',
      robots: pack ? 'index' : 'noindex-nofollow',
      publishedTime: pack?.createdAt,
      modifiedTime: pack?.updatedAt
    })
  },
  pendingComponent: RouteDetailPendingSkeleton,
  notFoundComponent: MissingCoursePackView,
  component: CoursePackDetailView
})
