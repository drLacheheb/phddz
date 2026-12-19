import react from '@astrojs/react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'astro/config'
import { astroCompressServer } from 'astro-compress/integration'
import { pdfAssets } from 'ui/pdf-assets'

export default defineConfig({
  output: 'server',
  adapter: astroCompressServer({ trustedProxyEnv: 'STUDENT_TRUSTED_PROXY' }),
  integrations: [react()],
  prefetch: {
    // Opt in to page links only. Astro also prefetches download links by default.
    prefetchAll: false,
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
      // Docker only needs Fastify plugins, react, react-dom, and i18next in node_modules.
      noExternal: ['lucide-react', 'cn']
    }
  }
})
