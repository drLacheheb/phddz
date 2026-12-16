import type { APIRoute } from 'astro'

import { proxyPublicJson, PUBLIC_SEARCH_PROXY_CACHE_CONTROL } from '../../../lib/json-proxy'

export const GET: APIRoute = ({ url }) =>
  proxyPublicJson(`/api/search${url.search}`, PUBLIC_SEARCH_PROXY_CACHE_CONTROL)
