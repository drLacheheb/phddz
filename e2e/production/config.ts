import { randomUUID } from 'node:crypto'

export type ServiceName = 'db' | 'api' | 'admin' | 'student'
export type AppName = Exclude<ServiceName, 'db'>

export const adminPort = 4183
export const studentPort = 4332
export const adminUrl = `http://127.0.0.1:${String(adminPort)}`
export const studentUrl = `http://127.0.0.1:${String(studentPort)}`

export const readiness = {
  database: { timeoutMs: 30_000, intervalMs: 1000 },
  http: { timeoutMs: 77_000, intervalMs: 1000, requestTimeoutMs: 5000 }
}

export function createProductionConfig(engine = 'docker', archives = false) {
  if (engine !== 'docker' && engine !== 'podman') {
    throw new Error('CONTAINER_ENGINE must be docker or podman')
  }
  return { engine, archives, network: `phddz-preview-${randomUUID()}` } as const
}

export type ProductionConfig = ReturnType<typeof createProductionConfig>
