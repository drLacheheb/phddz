import { defineHandler } from 'nitro'

import { handleCanonicalExamFileEvent } from '@/lib/pdf-proxy.server'

export default defineHandler((event) => handleCanonicalExamFileEvent(event))
