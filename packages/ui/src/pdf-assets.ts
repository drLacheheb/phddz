import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

import type { Plugin } from 'vite'

// Resolve from the UI workspace so the runtime, worker and standalone decoders
// always come from the same pnpm installation, including filtered Docker builds.
export function pdfAssets(assetsDir: string): Plugin {
  const require = createRequire(import.meta.url)
  const root = dirname(require.resolve('pdfjs-dist/package.json'))
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    version: string
  }
  const prefix = `${assetsDir}/pdfjs/${version}/`
  const files = new Map<string, string>([[`${prefix}LICENSE`, join(root, 'LICENSE')]])
  for (const directory of ['wasm', 'cmaps', 'standard_fonts', 'iccs']) {
    for (const file of readdirSync(join(root, directory))) {
      // PDF scripting is disabled in the preview.
      if (!file.startsWith('quickjs-')) {
        files.set(`${prefix}${directory}/${file}`, join(root, directory, file))
      }
    }
  }
  return {
    name: 'phddz-pdf-assets',
    config: () => ({ define: { __PDF_ASSETS_DIR__: JSON.stringify(assetsDir) } }),
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0]?.slice(1)
        if (!path?.startsWith(`${assetsDir}/pdfjs/`)) {
          next()
          return
        }
        const file = files.get(path)
        if (!file) {
          res.statusCode = 404
          res.end()
          return
        }
        let mime = 'application/octet-stream'
        if (file.endsWith('.wasm')) mime = 'application/wasm'
        if (file.endsWith('.js')) mime = 'text/javascript'
        res.setHeader('Content-Type', mime)
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      if (this.environment.config.consumer !== 'client') return
      for (const [fileName, path] of files) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
      }
    }
  }
}
