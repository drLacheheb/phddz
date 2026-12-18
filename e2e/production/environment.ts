import { CommandError } from '../helpers/run-command.ts'
import { waitForUrl, waitUntil } from '../helpers/wait-for-url.ts'
import { adminUrl, readiness, type ServiceName, studentUrl } from './config.ts'
import type { createContainers } from './containers.ts'
import { admin, api, database, type Service, student } from './services.ts'

type Containers = ReturnType<typeof createContainers>

async function waitForDatabase(containers: Containers, signal: AbortSignal) {
  await waitUntil(
    'PostgreSQL',
    async (deadline) => {
      try {
        await containers.checkDatabase(deadline)
        return true
      } catch (error) {
        // pg_isready: 1 = rejecting connections, 2 = no response yet.
        if (error instanceof CommandError && (error.code === 1 || error.code === 2)) {
          return false
        }
        throw error
      }
    },
    { ...readiness.database, signal }
  )
}

async function cleanup(containers: Containers, services: ServiceName[]) {
  const failures: unknown[] = []
  for (const service of [...services].reverse()) {
    try {
      await containers.remove(service)
    } catch (error) {
      failures.push(new Error(`Failed to remove ${service}`, { cause: error }))
    }
  }
  try {
    await containers.removeNetwork()
  } catch (error) {
    failures.push(new Error('Failed to remove the production test network', { cause: error }))
  }
  if (failures.length) {
    throw new AggregateError(failures, 'Production environment cleanup failed')
  }
}

async function prepareImages(containers: Containers) {
  await containers.checkEngine()
  for (const app of ['api', 'admin', 'student'] as const) {
    await containers.prepareImage(app)
  }
}

async function diagnostics(containers: Containers, services: ServiceName[]) {
  for (const service of services) {
    try {
      await containers.logs(service)
    } catch (error) {
      console.warn(`Could not read ${service} logs`, error)
    }
  }
}

export function createEnvironment(containers: Containers, signal: AbortSignal, wait = waitForUrl) {
  const services: ServiceName[] = []
  let networkCreated = false

  async function start(service: Service) {
    signal.throwIfAborted()
    // A failed publish or interrupted run can leave a partially created container.
    services.push(service.name)
    await containers.start(service)
  }

  async function startServices() {
    await start(database)
    await waitForDatabase(containers, signal)
    await start(api)
    await start(admin)
    await start(student)
    await wait(`${adminUrl}/api/health`, { ...readiness.http, signal })
    await wait(`${studentUrl}/robots.txt`, { ...readiness.http, signal })
    await containers.validateNginx()
  }

  return {
    prepare: () => prepareImages(containers),
    async start() {
      signal.throwIfAborted()
      await containers.createNetwork()
      networkCreated = true
      try {
        await startServices()
      } catch (error) {
        await diagnostics(containers, services)
        throw error
      }
    },
    async cleanup() {
      if (networkCreated) {
        networkCreated = false
        await cleanup(containers, services)
      }
    }
  }
}

interface ProductionEnvironment {
  prepare(): Promise<void>
  start(): Promise<void>
  verifyPersistence?(): Promise<void>
  cleanup(): Promise<void>
}

export async function withProductionEnvironment(
  environment: ProductionEnvironment,
  verify: () => Promise<void>
) {
  await environment.prepare()
  let verified = false
  try {
    await environment.start()
    await verify()
    await environment.verifyPersistence?.()
    verified = true
  } finally {
    const cleanupResult = environment.cleanup()
    if (verified) {
      await cleanupResult
    } else {
      // Report teardown errors without masking the startup or test failure.
      await cleanupResult.catch(console.error)
    }
  }
}
