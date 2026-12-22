import { createFileRoute, notFound, redirect } from '@tanstack/react-router'
import { extractPublicResourceId, getExamDetailPath, getExamSlug } from 'contracts/client'

import { examDetailQueryOptions } from '@/modules/exams/lib/exams-queries'
import ExamPreviewView, { MissingExamView } from '@/modules/exams/ui/views/exam-preview-view'
import { buildExamDetailSeo } from '@/modules/seo/lib/seo-detail-pages'
import { buildErrorRouteHead, buildRouteHead } from '@/modules/seo/lib/seo-head'
import { RouteDetailPendingSkeleton } from '@/modules/shell/ui/components/route-pending-skeleton'

export const Route = createFileRoute('/exams/$slug')({
  loader: async ({ context, params }) => {
    const id = extractPublicResourceId(params.slug)
    const detail = id
      ? await context.queryClient.query({ ...examDetailQueryOptions(id), staleTime: 'static' })
      : null
    if (!detail?.exam) {
      throw notFound()
    }
    const expectedSlug = getExamSlug(detail.exam)
    if (params.slug !== expectedSlug) {
      throw redirect({
        to: '/exams/$slug',
        params: { slug: expectedSlug },
        search: true,
        statusCode: 301
      })
    }
    return { detail }
  },
  head: ({ loaderData, match, params }) => {
    if (match.status === 'error') {
      return buildErrorRouteHead(match.context)
    }
    const { siteUrl, initialLanguage } = match.context
    const exam = loaderData?.detail.exam ?? null
    const canonicalPath = exam
      ? getExamDetailPath(exam)
      : `/exams/${encodeURIComponent(params.slug)}`
    const seo = buildExamDetailSeo({
      siteUrl,
      language: initialLanguage,
      canonicalPath,
      exam
    })
    return buildRouteHead({
      siteUrl,
      language: initialLanguage,
      seo,
      canonicalPath: exam ? canonicalPath : null,
      ogType: exam ? 'article' : 'website',
      robots: exam ? 'index' : 'noindex-nofollow',
      publishedTime: exam?.createdAt,
      modifiedTime: exam?.updatedAt
    })
  },
  pendingComponent: RouteDetailPendingSkeleton,
  notFoundComponent: MissingExamView,
  component: ExamPreviewView
})
