import { type ChildProcess, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'

import { expect } from '@playwright/test'

interface Origins {
  admin: string
  student: string
  port: string
}

async function requireFreePort(port: string) {
  const probe = createServer()
  probe.listen(Number(port))
  await once(probe, 'listening')
  await new Promise<void>((resolve, reject) =>
    probe.close((error) => {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
  )
}

async function waitForApi(server: ChildProcess, port: string) {
  await expect
    .poll(
      async () => {
        if (server.exitCode !== null || server.signalCode) {
          throw new Error(`Test API exited before listening on port ${port}`)
        }
        const response = await fetch(`http://127.0.0.1:${port}/api/health`).catch(() => null)
        return response?.ok
      },
      { timeout: 15000, intervals: [100, 250] }
    )
    .toBe(true)
}

// The preview servers proxy to a fixed port. Each mutable scenario gets a
// new API process so its data, caches and rate limits cannot leak across tests.
export async function withTestApi(origins: Origins, run: () => Promise<void>) {
  await requireFreePort(origins.port)
  const storage = await mkdtemp(join(tmpdir(), 'phddz-e2e-'))
  const server = spawn(process.execPath, ['apps/api/dist/index.js'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      PORT: origins.port,
      AUTO_MIGRATE: 'true',
      DATABASE_URL: 'memory://',
      REDIS_URL: '',
      STORAGE_DRIVER: 'local',
      STORAGE_ROOT: storage,
      BETTER_AUTH_URL: origins.admin,
      ALLOWED_ORIGINS: `${origins.admin},${origins.student}`,
      BETTER_AUTH_SECRET: 'e2e_test_secret_key_must_be_at_least_32_characters_long'
    }
  })
  try {
    await waitForApi(server, origins.port)
    await run()
  } finally {
    if (server.exitCode === null && !server.signalCode) {
      const exited = once(server, 'exit')
      server.kill('SIGTERM')
      await exited
    }
    await rm(storage, { recursive: true, force: true })
  }
}
