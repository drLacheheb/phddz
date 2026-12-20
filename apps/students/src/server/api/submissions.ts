import { defineHandler } from 'nitro'
import { assertMethod, getRequestIP } from 'nitro/h3'

import { handleSubmissionProxyRequest } from '@/modules/contribute/lib/submissions-proxy.server'

export default defineHandler((event) => {
  assertMethod(event, 'POST')
  return handleSubmissionProxyRequest(event.req, getRequestIP(event))
})
