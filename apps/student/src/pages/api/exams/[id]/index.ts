import type { APIRoute } from 'astro'

import { proxyPublicJson } from '../../../../lib/json-proxy'

export const GET: APIRoute = ({ params }) =>
  proxyPublicJson(`/api/exams/${encodeURIComponent(params.id ?? '')}`)
