import type { APIRoute } from 'astro'

import { proxyPublicJson } from '../../../../lib/json-proxy'

export const GET: APIRoute = ({ params }) =>
  proxyPublicJson(`/api/courses/${encodeURIComponent(params.id ?? '')}`)
