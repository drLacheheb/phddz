import { createFileRoute } from '@tanstack/react-router'

import { proxyCanonicalCourseSheetFile } from '@/lib/pdf-proxy.server'
import { methodNotAllowedGetHead } from '@/lib/public-api-proxy.server'

function handleGet({
  request,
  params
}: {
  request: Request
  params: { id: string; sheetId: string; filename: string }
}) {
  return proxyCanonicalCourseSheetFile({
    request,
    url: new URL(request.url),
    id: params.id,
    sheetId: params.sheetId,
    filename: params.filename
  })
}

export const Route = createFileRoute('/files/courses/$id/$sheetId/$filename')({
  server: {
    handlers: {
      GET: handleGet,
      ANY: methodNotAllowedGetHead
    }
  }
})
