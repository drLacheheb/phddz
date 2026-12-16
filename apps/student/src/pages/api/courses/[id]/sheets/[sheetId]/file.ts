import type { APIRoute } from 'astro'

import { proxyPublicPdfFile } from '../../../../../../lib/pdf-proxy'

const handleLegacyCourseSheetFile: APIRoute = async ({ params, request, url }) => {
  const id = params.id ?? ''
  const sheetId = params.sheetId ?? ''
  return proxyPublicPdfFile({
    request,
    url,
    upstreamPath: `/api/courses/${encodeURIComponent(id)}/sheets/${encodeURIComponent(sheetId)}/file`
  })
}

export const GET = handleLegacyCourseSheetFile
export const HEAD = handleLegacyCourseSheetFile
