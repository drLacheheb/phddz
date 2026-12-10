import './index.css'
import './lib/i18n'

import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster, TooltipProvider } from 'ui'

import { queryClient } from './lib/query-client'
import AdminDevtools from './modules/dashboard/ui/components/admin-devtools'
import AppDirectionProvider from './modules/dashboard/ui/components/app-direction-provider'
import { routeTree } from './routeTree.gen'

const router = createRouter({
  routeTree,
  context: {
    queryClient
  },
  scrollRestoration: true,
  defaultPreload: 'intent',
  defaultPreloadDelay: 50
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

const container = document.getElementById('app')
if (!container) {
  throw new Error('Failed to find the root element "app"')
}

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppDirectionProvider>
        <TooltipProvider>
          <Toaster>
            <RouterProvider router={router} />
          </Toaster>
        </TooltipProvider>
      </AppDirectionProvider>
      <AdminDevtools router={router} />
    </QueryClientProvider>
  </StrictMode>
)
