import { defineHandler } from 'nitro'

import { handlePublicCourseApiFileEvent } from '@/lib/pdf-proxy.server'

export default defineHandler((event) => handlePublicCourseApiFileEvent(event))
