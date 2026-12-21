import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import process from 'node:process'

import { runCommand } from '../helpers/run-command.ts'
import { waitForUrl } from '../helpers/wait-for-url.ts'
import { adminUrl, type Runtime, studentUrl } from './config.ts'

// Never let a developer's .env or exported storage settings redirect writes
// from these disposable containers into a live bucket or database.
function testEnvironment(engine: Runtime['engine']): NodeJS.ProcessEnv {
  const runtime =
    /^(PATH|HOME|USER|XDG_.*|DOCKER_.*|PODMAN_.*|CONTAINERS_.*|DBUS_SESSION_BUS_ADDRESS)$/
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => runtime.test(key)))
  return {
    ...env,
    // Rootless Podman cannot lower an inherited OOM score to Compose's zero
    // default when executing a health check.
    TEST_OOM_SCORE_ADJ:
      engine === 'podman' && process.platform === 'linux'
        ? readFileSync('/proc/self/oom_score_adj', 'utf8').trim()
        : '0',
    IMAGE_TAG: 'local',
    POSTGRES_PASSWORD: randomBytes(24).toString('hex'),
    S3_ACCESS_KEY_ID: randomBytes(10).toString('hex'),
    S3_SECRET_ACCESS_KEY: randomBytes(20).toString('hex'),
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    BETTER_AUTH_URL: adminUrl,
    PUBLIC_SITE_URL: studentUrl,
    ALLOWED_ORIGINS: `${adminUrl},${studentUrl}`
  }
}

async function publishedExam(signal: AbortSignal) {
  const request = { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) }
  const list = await fetch(`${studentUrl}/api/exams`, request)
  assert.equal(list.status, 200)
  const { items } = (await list.json()) as { items: { id: string }[] }
  const id = items[0]?.id
  assert.ok(id, 'Expected the exam uploaded by the PDF tests')
  const file = await fetch(`${studentUrl}/api/exams/${encodeURIComponent(id)}/file`, request)
  assert.equal(file.status, 200)
  const bytes = Buffer.from(await file.arrayBuffer())
  assert.equal(bytes.subarray(0, 5).toString(), '%PDF-')
  return { id, checksum: createHash('sha256').update(bytes).digest('hex') }
}

type Stack = Runtime & { storage: 'local' | 's3' }

function composeCommands({ engine, signal, storage }: Stack, run: typeof runCommand) {
  const env = testEnvironment(engine)
  const args = [
    'compose',
    '--project-name',
    `phddz-preview-${randomUUID()}`,
    '--env-file',
    '/dev/null',
    '-f',
    'docker-compose.dokploy.yml',
    '-f',
    'e2e/production/compose.test.yml'
  ]
  if (storage === 'local') {
    args.push('-f', 'e2e/production/compose.local.yml')
  }
  const compose = (...command: string[]) => run(engine, [...args, ...command], { env, signal })
  const maintenance = (...command: string[]) =>
    run(engine, [...args, ...command], { env, timeoutMs: 90_000 })
  return { compose, maintenance }
}

async function verifySharedSitemapCache(
  compose: (...command: string[]) => Promise<void>,
  signal: AbortSignal
) {
  const request = { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]) }
  const response = await fetch(`${studentUrl}/sitemap.xml`, request)
  assert.equal(response.status, 200)
  assert.match(await response.text(), /<loc>[^<]+\/exams<\/loc>/)
  await compose(
    'exec',
    '-T',
    'redis',
    'sh',
    '-ec',
    'key=$(redis-cli --raw KEYS "phddz:student:cache:*" | head -n 1); test -n "$key" && test "$(redis-cli --raw TTL "$key")" -gt 0'
  )
}

export async function verifyStack(stack: Stack, verify: () => Promise<void>, run = runCommand) {
  const { signal, storage } = stack
  const { compose, maintenance } = composeCommands(stack, run)
  async function start() {
    await compose('up', '--detach', '--no-build', '--wait', '--wait-timeout', '120')
    await compose('exec', '-T', 'admin', 'nginx', '-t')
    await waitForUrl(`${adminUrl}/api/health`, { signal })
    await waitForUrl(`${studentUrl}/robots.txt`, { signal })
  }
  console.info(`Verifying ${storage} storage with ${stack.engine} Compose`)
  await compose('config', '--quiet')
  let passed = false
  try {
    await start()
    await verify()
    if (storage === 's3') {
      // The publish operation must advance a shared, non-expiring generation.
      await compose(
        'exec',
        '-T',
        'redis',
        'sh',
        '-ec',
        'test "$(redis-cli --raw PTTL phddz:catalog:ver)" = -1'
      )
      await verifySharedSitemapCache(compose, signal)
      const before = await publishedExam(signal)
      await compose('down', '--timeout', '10')
      await start()
      assert.deepEqual(await publishedExam(signal), before)
      console.info('Verified the exam record and PDF checksum after container recreation')
    }
    passed = true
  } catch (error) {
    await maintenance('logs', '--tail', '80').catch(console.warn)
    throw error
  } finally {
    const cleanup = maintenance('down', '--volumes', '--timeout', '10')
    // Cleanup must survive cancellation and preserve the first failure.
    await (passed ? cleanup : cleanup.catch(console.error))
  }
}
