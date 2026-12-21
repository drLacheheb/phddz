import './index.css'

import { QueryClientProvider } from '@tanstack/react-query'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { I18nProvider } from 'i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Toaster, TooltipProvider } from 'ui'

import { adminI18n } from './lib/i18n'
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
  defaultPreloadDelay: 50,
  defaultPreloadStaleTime: 0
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
    <I18nProvider instance={adminI18n}>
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
    </I18nProvider>
  </StrictMode>
)
