import type { APIRoute } from 'astro'

import { proxyPublicJson } from '../../../lib/json-proxy'

export const GET: APIRoute = ({ url }) => proxyPublicJson(`/api/materials${url.search}`)
