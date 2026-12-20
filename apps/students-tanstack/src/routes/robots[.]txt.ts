import { createFileRoute } from '@tanstack/react-router'

import { getSiteBaseUrl } from '@/lib/api'
import { methodNotAllowedGetHead } from '@/lib/public-api-proxy.server'

function handleRobotsRequest({ request }: { request: Request }) {
  const siteUrl = getSiteBaseUrl(new URL(request.url))
  const body = `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  })
}

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: handleRobotsRequest,
      ANY: methodNotAllowedGetHead
    }
  }
})
