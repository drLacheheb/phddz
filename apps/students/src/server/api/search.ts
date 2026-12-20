import { defineHandler } from 'nitro'

import { proxyPublicSearchEvent } from '@/lib/json-proxy.server'

export default defineHandler((event) => proxyPublicSearchEvent(event))
