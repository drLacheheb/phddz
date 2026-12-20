import { defineHandler } from 'nitro'

import { proxyPublicCollectionEvent } from '@/lib/json-proxy.server'

export default defineHandler((event) => proxyPublicCollectionEvent(event, 'materials'))
