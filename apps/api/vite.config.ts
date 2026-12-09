import devServer from '@hono/vite-dev-server'
import { defineConfig } from 'vite'

export default defineConfig({
  envDir: '../..',
  plugins: [
    devServer({
      entry: 'src/index.ts',
      exclude: [/^\/@.+$/, /^\/node_modules\/.+$/]
    })
  ],
  server: {
    port: 4000
  }
})
