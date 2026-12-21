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

async function waitForServer(server: ChildProcess, url: string) {
  await expect
    .poll(
      async () => {
        if (server.exitCode !== null || server.signalCode) {
          throw new Error(`Test server exited before serving ${url}`)
        }
        const response = await fetch(url).catch(() => null)
        return response?.ok
      },
      { timeout: 15000, intervals: [100, 250] }
    )
    .toBe(true)
}

async function stopServer(server: ChildProcess) {
  if (server.exitCode === null && server.signalCode === null) {
    const exited = once(server, 'exit')
    server.kill('SIGTERM')
    await exited
  }
}

interface NitroOptions {
  student: URL
  apiUrl: string
  redisUrl?: string
}

export async function withNitro(options: NitroOptions, run: () => Promise<void>) {
  await requireFreePort(options.student.port)
  const nitro = spawn(process.execPath, ['apps/students/.output/server/index.mjs'], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: {
      ...process.env,
      NITRO_HOST: options.student.hostname,
      NITRO_PORT: options.student.port,
      API_INTERNAL_URL: options.apiUrl,
      PUBLIC_SITE_URL: options.student.origin,
      REDIS_URL: options.redisUrl ?? ''
    }
  })
  try {
    await waitForServer(nitro, `${options.student.origin}/favicon.svg`)
    await run()
  } finally {
    await stopServer(nitro)
  }
}

// Each mutable scenario gets a fresh API and caches so data cannot leak across tests.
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
  const apiUrl = `http://127.0.0.1:${origins.port}`
  try {
    await waitForServer(server, `${apiUrl}/api/health`)
    await withNitro({ student: new URL(origins.student), apiUrl }, run)
  } finally {
    await stopServer(server)
    await rm(storage, { recursive: true, force: true })
  }
}
