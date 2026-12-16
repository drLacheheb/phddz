import type { APIRoute } from 'astro'

import { proxyPublicPdfFile } from '../../../../lib/pdf-proxy'

const handleLegacyExamFile: APIRoute = async ({ params, request, url }) => {
  const id = params.id ?? ''
  return proxyPublicPdfFile({
    request,
    url,
    upstreamPath: `/api/exams/${encodeURIComponent(id)}/file`
  })
}

export const GET = handleLegacyExamFile
export const HEAD = handleLegacyExamFile
