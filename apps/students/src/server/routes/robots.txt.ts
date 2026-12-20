import { defineHandler } from 'nitro'
import { assertMethod } from 'nitro/h3'

import { getSiteBaseUrl } from '@/lib/api'

export default defineHandler((event) => {
  assertMethod(event, 'GET', true)
  const siteUrl = getSiteBaseUrl(event.url)
  const body = `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${siteUrl}/sitemap.xml\n`

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600'
    }
  })
})
