import { defineHandler } from 'nitro'

import { handleCanonicalCourseFileEvent } from '@/lib/pdf-proxy.server'

export default defineHandler((event) => handleCanonicalCourseFileEvent(event))
