import { createFileRoute } from '@tanstack/react-router'

import { handlePublicApiProxy, methodNotAllowedGetHead } from '@/lib/public-api-proxy.server'

function handleGet({ request, params }: { request: Request; params: { _splat?: string } }) {
  return handlePublicApiProxy(request, params._splat ?? '')
}

export const Route = createFileRoute('/api/$')({
  server: {
    handlers: {
      GET: handleGet,
      ANY: methodNotAllowedGetHead
    }
  }
})
