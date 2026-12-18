import path from 'node:path'
import process from 'node:process'

import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { pdfAssets } from 'ui/pdf-assets'
import { defineConfig } from 'vite'
import { compression } from 'vite-plugin-compression2'

const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:4000'

export default defineConfig({
  plugins: [
    tailwindcss(),
    tanstackRouter({
      target: 'react',
      routesDirectory: './src/routes',
      generatedRouteTree: './src/routeTree.gen.ts',
      autoCodeSplitting: true
    }),
    react(),
    pdfAssets('assets'),
    compression({
      algorithms: ['gzip'],
      exclude: [/\.(map)$/]
    })
  ],
  publicDir: path.resolve(import.meta.dirname, '../../packages/ui/public'),
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src')
    }
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: apiProxyTarget,
        changeOrigin: true,
        configure(proxy) {
          // Vite receives clients directly in dev and preview. Ignore supplied IP headers.
          proxy.on('start', (req) => {
            const ip = req.socket.remoteAddress ?? ''
            req.headers['x-forwarded-for'] = ip
            req.headers['x-real-ip'] = ip
          })
        }
      }
    }
  },
  preview: {
    port: 4173
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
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
            },
            {
              name: 'ui-vendor',
              test: /node_modules[\\/](@base-ui|lucide-react|cmdk|class-variance-authority)[\\/]/,
              priority: 10
            }
          ]
        }
      }
    }
  }
})
