import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { pdfAssets } from 'ui/pdf-assets'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  server: {
    port: 5175
  },
  publicDir: path.resolve(import.meta.dirname, '../../packages/ui/public'),
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    },
    dedupe: ['react', 'react-dom']
  },
  environments:
    command === 'build'
      ? {
          ssr: {
            resolve: {
              noExternal: true
            }
          }
        }
      : undefined,
  build: {
    copyPublicDir: true,
    assetsInlineLimit: 0
  },
  plugins: [
    devtools(),
    nitro({
      serverDir: './src/server',
      alias: {
        '@': path.resolve(import.meta.dirname, './src')
      },
      wasm: false,
      compressPublicAssets: { gzip: true, brotli: true, zstd: false },
      routeRules: {
        '/assets/**': {
          headers: { 'cache-control': 'public, max-age=31536000, immutable' }
        }
      }
    }),
    tailwindcss(),
    tanstackStart(),
    react(),
    pdfAssets('assets')
  ]
}))
