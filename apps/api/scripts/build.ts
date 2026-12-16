import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Bundle all pure-JS runtime dependencies into a single minified ESM file so the
// production Docker container runs without node_modules. Keep local-dev-only PGlite
// external so it is loaded lazily only when DATABASE_URL is not postgres://.
await build({
  entryPoints: [resolve(apiRoot, 'src/index.ts')],
  bundle: true,
  minify: true,
  platform: 'node',
  target: 'node26',
  format: 'esm',
  banner: {
    js: "import { createRequire as __phddzCreateRequire } from 'node:module'; const require = __phddzCreateRequire(import.meta.url);"
  },
  external: ['@electric-sql/pglite', 'drizzle-orm/pglite', 'drizzle-orm/pglite/migrator'],
  outfile: resolve(apiRoot, 'dist/index.js')
})
