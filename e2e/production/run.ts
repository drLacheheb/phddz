import process from 'node:process'

import { CommandError, runCommand } from '../helpers/run-command.ts'
import { createComposeEnvironment } from './compose.ts'
import { createProductionConfig } from './config.ts'
import { createContainers } from './containers.ts'
import { createEnvironment, withProductionEnvironment } from './environment.ts'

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
  const config = createProductionConfig(
    process.env.CONTAINER_ENGINE,
    process.argv.includes('--archives')
  )
  const controller = new AbortController()
  const { signal } = controller
  const environment = process.argv.includes('--prebuilt')
    ? createComposeEnvironment(config, signal)
    : createEnvironment(createContainers(config, signal), signal)
  console.info(`Production verification with ${config.engine} on ${config.network}`)

  function interrupt(name: NodeJS.Signals) {
    process.exitCode = name === 'SIGINT' ? 130 : 143
    controller.abort(new Error(`Production verification interrupted by ${name}`))
  }
  process.on('SIGINT', interrupt)
  process.on('SIGTERM', interrupt)
  try {
    await withProductionEnvironment(environment, () => runProductionTests(signal))
  } finally {
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
  }
}

await main().catch((error: unknown) => {
  console.error(error)
  process.exitCode ??= error instanceof CommandError ? (error.code ?? 1) : 1
})
