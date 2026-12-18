import { mkdir } from 'node:fs/promises'
import process from 'node:process'

import { runCommand } from '../helpers/run-command.ts'
import type { AppName, ProductionConfig, ServiceName } from './config.ts'
import { imageName, type Service } from './services.ts'

async function loadArchive(
  app: AppName,
  runtime: { engine: ProductionConfig['engine']; signal: AbortSignal },
  run: typeof runCommand
) {
  // Test the same BuildKit archive whose OCI layout goes to the publisher.
  const archive = `dist/${app}.tar`
  const layout = `dist/verified/${app}`
  const { engine, signal } = runtime
  await run(engine, ['image', 'load', '--input', archive], { signal })
  await mkdir(layout, { recursive: true })
  await run('tar', ['-xf', archive, '-C', layout], { signal })
}

function runArgs(network: string, service: Service) {
  const { name, image, publish, environment } = service
  const args = [
    'run',
    '-d',
    '--network',
    network,
    '--name',
    `${network}-${name}`,
    '--network-alias',
    name
  ]
  if (publish) {
    args.push('-p', `127.0.0.1:${String(publish.host)}:${String(publish.container)}`)
  }
  if (name !== 'db') {
    args.push('--pull=never')
  }
  // Forward values through the CLI's environment, keeping them out of argv.
  for (const key of Object.keys(environment ?? {})) {
    args.push('-e', key)
  }
  return [...args, image]
}

export function createContainers(
  { engine, network, archives }: ProductionConfig,
  signal: AbortSignal,
  run = runCommand
) {
  const name = (service: ServiceName) => `${network}-${service}`
  // Finish network creation so an interrupt cannot race the cleanup decision.
  // Teardown needs time for Podman's graceful stop before forced removal.
  const maintenance = (args: string[]) => run(engine, args, { timeoutMs: 30_000 })

  return {
    checkEngine: () => run(engine, ['info'], { signal, timeoutMs: 15_000, quiet: true }),
    prepareImage(app: AppName) {
      if (archives) {
        return loadArchive(app, { engine, signal }, run)
      }
      console.info(`Building Dockerfile.${app}`)
      return run(engine, ['build', '-q', '-f', `Dockerfile.${app}`, '-t', imageName(app), '.'], {
        signal
      })
    },
    createNetwork: () => maintenance(['network', 'create', network]),
    start: (service: Service) =>
      run(engine, runArgs(network, service), {
        signal,
        env: { ...process.env, ...service.environment }
      }),
    checkDatabase: (deadline: AbortSignal) =>
      run(engine, ['exec', name('db'), 'pg_isready', '-q', '-h', '127.0.0.1', '-U', 'postgres'], {
        signal: deadline
      }),
    validateNginx: () =>
      run(engine, ['exec', name('admin'), 'nginx', '-t'], { signal, timeoutMs: 15_000 }),
    logs(service: ServiceName) {
      console.info(`Startup logs for ${service}:`)
      return maintenance(['logs', name(service)])
    },
    remove: (service: ServiceName) => maintenance(['rm', '-fv', name(service)]),
    removeNetwork: () => maintenance(['network', 'rm', network])
  }
}
