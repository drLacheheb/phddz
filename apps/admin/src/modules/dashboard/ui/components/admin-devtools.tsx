import type { AnyRouter } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools').then((res) => ({
        default: res.ReactQueryDevtools
      }))
    )
  : null

const TanStackRouterDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-router-devtools').then((res) => ({
        default: res.TanStackRouterDevtools
      }))
    )
  : null

export default function AdminDevtools({ router }: { router: AnyRouter }) {
  if (!ReactQueryDevtools || !TanStackRouterDevtools) {
    return null
  }

  return (
    <Suspense fallback={null}>
      <ReactQueryDevtools initialIsOpen={false} />
      <TanStackRouterDevtools router={router} position="bottom-right" />
    </Suspense>
  )
}
