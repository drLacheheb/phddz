import type { APIRoute } from 'astro'

import { proxyPublicPdfFile } from '../../../../lib/pdf-proxy'

const handleExamPdfRequest: APIRoute = async ({ params, request, url }) => {
  const id = params.id ?? ''
  const encodedId = encodeURIComponent(id)
  return proxyPublicPdfFile({
    request,
    url,
    upstreamPath: `/api/exams/${encodedId}/file`,
    requestedFilename: params.filename,
    canonicalFileBasePath: `/files/exams/${encodedId}`
  })
}

export const GET = handleExamPdfRequest
export const HEAD = handleExamPdfRequest
