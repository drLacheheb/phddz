import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { pdfAssets } from 'ui/pdf-assets'
import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    port: 5175
  },
  publicDir: path.resolve(import.meta.dirname, '../../packages/ui/public'),
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    }
  },
  plugins: [devtools(), nitro(), tailwindcss(), tanstackStart(), react(), pdfAssets('assets')]
})
