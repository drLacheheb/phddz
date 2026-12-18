import { mkdir } from 'node:fs/promises'
import process from 'node:process'

import { CommandError, runCommand } from '../helpers/run-command.ts'
import { verifyStack } from './compose.ts'
import type { Runtime } from './config.ts'

export async function prepareImages(
  { engine, signal }: Runtime,
  archives: boolean,
  run = runCommand
) {
  for (const app of ['api', 'admin', 'student']) {
    if (archives) {
      // Both the engine and the publisher consume this exact Bake archive.
      const archive = `dist/${app}.tar`
      const layout = `dist/verified/${app}`
      await run(engine, ['image', 'load', '--input', archive], { signal })
      await mkdir(layout, { recursive: true })
      await run('tar', ['-xf', archive, '-C', layout], { signal })
      continue
    }
    const image = `localhost/phddz-pdf-${app}:latest`
    await run(engine, ['build', '-q', '-f', `Dockerfile.${app}`, '-t', image, '.'], { signal })
  }
}

function runProductionTests(signal: AbortSignal) {
  return runCommand(
    'pnpm',
    ['test:pdf', '--project=chromium', '--output=test-results/production'],
    {
      env: { ...process.env, PDF_PRODUCTION: '1', PDF_BENCH: '' },
      signal
    }
  )
}

async function main() {
  const engine = process.env.CONTAINER_ENGINE ?? 'docker'
  if (engine !== 'docker' && engine !== 'podman') {
    throw new Error('CONTAINER_ENGINE must be docker or podman')
  }
  if (process.argv.slice(2).some((arg) => arg !== '--archives')) {
    throw new Error(
      'Usage: pnpm test:production [--archives] (both storage modes run automatically)'
    )
  }
  const controller = new AbortController()
  const { signal } = controller

  function interrupt(name: NodeJS.Signals) {
    process.exitCode = name === 'SIGINT' ? 130 : 143
    controller.abort(new Error(`Production verification interrupted by ${name}`))
  }
  process.on('SIGINT', interrupt)
  process.on('SIGTERM', interrupt)
  try {
    await prepareImages({ engine, signal }, process.argv.includes('--archives'))
    for (const storage of ['local', 's3'] as const) {
      await verifyStack({ engine, signal, storage }, () => runProductionTests(signal))
    }
  } finally {
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
  }
}

if (import.meta.main) {
  await main().catch((error: unknown) => {
    console.error(error)
    process.exitCode ??= error instanceof CommandError ? (error.code ?? 1) : 1
  })
}
