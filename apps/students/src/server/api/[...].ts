import { defineHandler } from 'nitro'
import { assertMethod } from 'nitro/h3'

import { notFoundApiJson } from '@/lib/json-proxy.server'

export default defineHandler((event) => {
  assertMethod(event, 'GET', true)
  return notFoundApiJson()
})
