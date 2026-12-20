import { defineHandler } from 'nitro'

import { handleSitemapRequest } from '@/modules/seo/lib/sitemap-routes.server'

export default defineHandler((event) => handleSitemapRequest(event))
