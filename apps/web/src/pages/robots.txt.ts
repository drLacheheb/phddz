import type { APIRoute } from 'astro'

import { getSiteBaseUrl } from '../lib/api'

export const GET: APIRoute = ({ url }) => {
  const siteUrl = getSiteBaseUrl(url)
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8'
    }
  })
}
