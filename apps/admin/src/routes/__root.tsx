import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'
import { Toaster, TooltipProvider } from 'ui'

import NotFoundView from '@/modules/dashboard/ui/views/not-found-view'
import RouteErrorView from '@/modules/dashboard/ui/views/route-error-view'

const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((res) => ({
        default: res.ReactQueryDevtools
      }))
    )
  : () => null

const TanStackRouterDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-router-devtools').then((res) => ({
        default: res.TanStackRouterDevtools
      }))
    )
  : () => null

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: RootComponent,
  notFoundComponent: NotFoundView,
  errorComponent: RouteErrorView
})

function RootComponent() {
  return (
    <TooltipProvider>
      <Toaster>
        <Outlet />
      </Toaster>
      {import.meta.env.DEV && (
        <Suspense fallback={null}>
          <ReactQueryDevtools initialIsOpen={false} />
          <TanStackRouterDevtools position="bottom-right" />
        </Suspense>
      )}
    </TooltipProvider>
  )
}
