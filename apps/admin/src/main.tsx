import './index.css'

import { QueryClientProvider } from '@tanstack/react-query'
import React from 'react'
import { createRoot } from 'react-dom/client'

import App from './App'
import { queryClient } from './lib/query-client'

const container = document.getElementById('app')
if (!container) {
  throw new Error('Failed to find the root element "app"')
}

createRoot(container).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>
)
