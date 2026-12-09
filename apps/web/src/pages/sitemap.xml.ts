import type { APIRoute } from 'astro'

import { getSiteBaseUrl } from '../lib/api'

export const GET: APIRoute = ({ url }) => {
  const siteUrl = getSiteBaseUrl(url)

  // Add published exam slugs, non empty course pack slugs, and active material hubs here per sprint
  const staticPaths = ['/']
  const urlsXml = staticPaths
    .map((pathname) => `  <url>\n    <loc>${siteUrl}${pathname}</loc>\n  </url>`)
    .join('\n')

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8'
    }
  })
}
