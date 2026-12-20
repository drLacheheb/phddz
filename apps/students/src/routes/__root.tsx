import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'

import { loadStudentLocale } from '@/lib/i18n'
import { getRootSsrContext } from '@/lib/ssr-context'
import { getRootHead, getRootResponseHeaders } from '@/modules/shell/lib/root-head'
import RootDocumentView from '@/modules/shell/ui/views/root-document-view'
import StudentNotFoundView from '@/modules/shell/ui/views/student-not-found-view'

export interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async () => {
    const context = getRootSsrContext()
    await loadStudentLocale(context.initialLanguage)
    return context
  },
  headers: ({ matches }) => getRootResponseHeaders(matches),
  head: getRootHead,
  notFoundComponent: StudentNotFoundView,
  shellComponent: RootDocumentView
})
