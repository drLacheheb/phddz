import { defineHandler } from 'nitro'

import { proxyPublicResourceEvent } from '@/lib/json-proxy.server'

export default defineHandler((event) => proxyPublicResourceEvent(event, 'materials', 'slug'))
