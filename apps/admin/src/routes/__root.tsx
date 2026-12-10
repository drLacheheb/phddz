import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext } from '@tanstack/react-router'

import NotFoundView from '@/modules/dashboard/ui/views/not-found-view'
import RouteErrorView from '@/modules/dashboard/ui/views/route-error-view'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  notFoundComponent: NotFoundView,
  errorComponent: RouteErrorView
})
