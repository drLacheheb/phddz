import type { APIRoute } from 'astro'

import { proxyPublicPdfFile } from '../../../../../lib/pdf-proxy'

const handleCourseSheetPdfRequest: APIRoute = async ({ params, request, url }) => {
  const id = params.id ?? ''
  const sheetId = params.sheetId ?? ''
  const encodedId = encodeURIComponent(id)
  const encodedSheetId = encodeURIComponent(sheetId)
  return proxyPublicPdfFile({
    request,
    url,
    upstreamPath: `/api/courses/${encodedId}/sheets/${encodedSheetId}/file`,
    requestedFilename: params.filename,
    canonicalFileBasePath: `/files/courses/${encodedId}/${encodedSheetId}`
  })
}

export const GET = handleCourseSheetPdfRequest
export const HEAD = handleCourseSheetPdfRequest
