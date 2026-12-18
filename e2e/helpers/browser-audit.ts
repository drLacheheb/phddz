import type { Page } from '@playwright/test'
import { buildSync } from 'esbuild'

import type { collect as mobile } from './mobile'
import type { collect as ux } from './ux'

interface Audits {
  mobile: typeof mobile
  ux: typeof ux
}

// Playwright serializes evaluate callbacks without their imported functions.
// Bundle each DOM audit once per worker and run it against a single layout.
const scripts = new Map<string, string>()
export function runAudit<Name extends keyof Audits>(
  page: Page,
  name: Name,
  config: Parameters<Audits[Name]>[0]
) {
  let script = scripts.get(name)
  if (!script) {
    const result = buildSync({
      entryPoints: [`e2e/helpers/${name}/index.ts`],
      bundle: true,
      write: false,
      format: 'iife',
      globalName: 'audit',
      target: 'es2022'
    })
    script = result.outputFiles[0]?.text
    if (!script) {
      throw new Error(`Missing ${name} audit`)
    }
    scripts.set(name, script)
  }
  return page.evaluate<ReturnType<Audits[Name]>>(
    `(() => {${script}\nreturn audit.collect(${JSON.stringify(config)})})()`
  )
}
