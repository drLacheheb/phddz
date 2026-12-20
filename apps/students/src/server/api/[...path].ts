import { defineHandler } from 'nitro'
import { assertMethod } from 'nitro/h3'

import { handlePublicApiProxy } from '@/lib/public-api-proxy.server'

export default defineHandler((event) => {
  assertMethod(event, 'GET', true)
  return handlePublicApiProxy(event.req, event.context.params?.path ?? '')
})
