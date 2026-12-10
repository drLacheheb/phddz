import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

interface ApiPackageManifest {
  dependencies?: Record<string, string>
}

const apiRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(
  readFileSync(resolve(apiRoot, 'package.json'), 'utf8')
) as ApiPackageManifest

// Keep external npm packages out of the bundle while inlining internal workspace packages (e.g. contracts)
const external = Object.entries(packageJson.dependencies ?? {})
  .filter(([, version]) => !version.startsWith('workspace:'))
  .map(([name]) => name)

await build({
  entryPoints: [resolve(apiRoot, 'src/index.ts')],
  bundle: true,
  platform: 'node',
  target: 'node26',
  format: 'esm',
  external,
  outfile: resolve(apiRoot, 'dist/index.js')
})
