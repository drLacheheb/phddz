import { defineHandler } from 'nitro'

import { handlePublicExamApiFileEvent } from '@/lib/pdf-proxy.server'

export default defineHandler((event) => handlePublicExamApiFileEvent(event))
