import node from '@astrojs/node'
import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { pdfAssets } from 'ui/pdf-assets'

export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone'
  }),
  integrations: [react()],
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover'
  },
  publicDir: '../../packages/ui/public',
  server: {
    port: 5174
  },
  vite: {
    plugins: [tailwindcss(), pdfAssets('_astro')],
    ssr: {
      // Tree-shake and inline icon/class utilities into the SSR bundle so production
      // Docker only needs react, react-dom, and i18next in node_modules.
      noExternal: ['lucide-react', 'cn']
    }
  }
})
