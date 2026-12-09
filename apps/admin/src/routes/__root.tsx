import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router'
import { AlertCircle } from 'lucide-react'
import { lazy, Suspense, useEffect } from 'react'
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Toaster,
  TooltipProvider
} from 'ui'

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
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent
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

function NotFoundComponent() {
  return (
    <main className="min-h-screen bg-background flex items-center justify-center p-6">
      <Empty className="max-w-sm border border-border">
        <EmptyHeader>
          <EmptyTitle>Page not found</EmptyTitle>
          <EmptyDescription>The requested admin route does not exist.</EmptyDescription>
        </EmptyHeader>
        <Button render={<Link to="/exams" />} nativeButton={false}>
          Back to PhD Exams
        </Button>
      </Empty>
    </main>
  )
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  useEffect(() => {
    console.error('Admin route error:', error)
  }, [error])

  return (
    <main className="min-h-screen bg-sidebar flex items-center justify-center p-6">
      <Card className="w-full max-w-md">
        <CardHeader className="items-center text-center gap-2">
          <AlertCircle className="size-6 text-destructive" aria-hidden="true" />
          <CardTitle>Something went wrong</CardTitle>
          <CardDescription>
            {error instanceof Error
              ? error.message
              : 'An unexpected error occurred while loading this page.'}
          </CardDescription>
        </CardHeader>
        <CardContent />
        <CardFooter className="justify-center gap-2">
          <Button type="button" onClick={reset}>
            Try Again
          </Button>
          <Button variant="outline" render={<Link to="/exams" />} nativeButton={false}>
            Go to PhD Exams
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
