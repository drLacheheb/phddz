import { defineHandler } from 'nitro'

import { handleSitemapShardRequest } from '@/modules/seo/lib/sitemap-routes.server'

export default defineHandler((event) => handleSitemapShardRequest(event))
