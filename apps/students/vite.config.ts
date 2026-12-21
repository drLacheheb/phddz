import path from 'node:path'

import tailwindcss from '@tailwindcss/vite'
import { devtools } from '@tanstack/devtools-vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'
import { nitro } from 'nitro/vite'
import { pdfAssets } from 'ui/pdf-assets'
import { defineConfig } from 'vite'

const PUBLIC_CACHE_HEADERS = {
  headers: { 'cache-control': 'public, max-age=86400, stale-while-revalidate=604800' }
}

const PUBLIC_STATIC_FILES = [
  '/apple-touch-icon.png',
  '/favicon-48x48.png',
  '/favicon.ico',
  '/favicon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/logo.svg',
  '/og-image-ar.png',
  '/og-image.png',
  '/site.webmanifest'
]

const publicFileRouteRules = Object.fromEntries(
  PUBLIC_STATIC_FILES.map((filePath) => [filePath, PUBLIC_CACHE_HEADERS])
)

export default defineConfig(({ command }) => ({
  server: {
    port: 5174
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
          client: {
            build: {
              rolldownOptions: {
                output: {
                  codeSplitting: {
                    groups: [
                      {
                        name: 'react-vendor',
                        test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
                        priority: 30
                      },
                      {
                        name: 'tanstack-vendor',
                        test: /node_modules[\\/]@tanstack[\\/]/,
                        priority: 20
                      }
                    ]
                  }
                }
              }
            }
          },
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
        '/_serverFn/**': {
          headers: { 'cache-control': 'no-store' }
        },
        '/assets/**': {
          headers: { 'cache-control': 'public, max-age=31536000, immutable' }
        },
        ...publicFileRouteRules
      }
    }),
    tailwindcss(),
    tanstackStart(),
    react(),
    pdfAssets('assets')
  ]
}))
