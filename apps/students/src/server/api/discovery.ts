import { defineHandler } from 'nitro'

import { proxyPublicJsonEvent } from '@/lib/json-proxy.server'

export default defineHandler((event) => proxyPublicJsonEvent(event, '/api/discovery'))
