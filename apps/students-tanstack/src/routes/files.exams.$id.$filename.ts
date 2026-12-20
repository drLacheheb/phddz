import { createFileRoute } from '@tanstack/react-router'

import { proxyCanonicalExamFile } from '@/lib/pdf-proxy.server'
import { methodNotAllowedGetHead } from '@/lib/public-api-proxy.server'

function handleGet({
  request,
  params
}: {
  request: Request
  params: { id: string; filename: string }
}) {
  return proxyCanonicalExamFile({
    request,
    url: new URL(request.url),
    id: params.id,
    filename: params.filename
  })
}

export const Route = createFileRoute('/files/exams/$id/$filename')({
  server: {
    handlers: {
      GET: handleGet,
      ANY: methodNotAllowedGetHead
    }
  }
})
