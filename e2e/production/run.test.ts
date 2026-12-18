import assert from 'node:assert/strict'
import { test } from 'node:test'

import { verifyStack } from './compose.ts'
import { prepareImages } from './run.ts'

await test('a missing archive stops verification without pulling or rebuilding', async () => {
  const calls: string[] = []
  const runtime = { engine: 'docker', signal: new AbortController().signal } as const
  await assert.rejects(
    prepareImages(runtime, true, (_, args) => {
      calls.push(args.join(' '))
      return Promise.reject(new Error('Missing archive'))
    }),
    /Missing archive/
  )
  assert.deepEqual(calls, ['image load --input dist/api.tar'])
})

await test('each storage mode uses its own project and ignores external service settings', async () => {
  const projects = new Set<string>()
  const signal = new AbortController().signal
  for (const storage of ['local', 's3'] as const) {
    const stack = { engine: 'docker', storage, signal } as const
    await assert.rejects(
      verifyStack(
        stack,
        () => assert.fail(),
        (_, args, options) => {
          const project = args[args.indexOf('--project-name') + 1]
          assert.ok(project)
          assert.match(project, /^phddz-preview-/)
          projects.add(project)
          assert.equal(args[args.indexOf('--env-file') + 1], '/dev/null')
          assert.ok(args.includes('e2e/production/compose.test.yml'))
          assert.equal(args.includes('e2e/production/compose.local.yml'), storage === 'local')
          assert.equal(options?.env?.S3_ENDPOINT, undefined)
          assert.equal(options?.env?.REDIS_URL, undefined)
          assert.equal(options?.env?.DATABASE_URL, undefined)
          assert.ok(options?.env?.POSTGRES_PASSWORD)
          assert.ok(!args.join(' ').includes(options.env.POSTGRES_PASSWORD))
          return Promise.reject(new Error('Invalid configuration'))
        }
      ),
      /Invalid configuration/
    )
  }
  assert.equal(projects.size, 2)
})

await test('interrupted startup cleans up volumes and preserves the startup failure', async (context) => {
  const controller = new AbortController()
  const stack = { engine: 'podman', storage: 's3', signal: controller.signal } as const
  const report = context.mock.method(console, 'error', () => undefined)
  let cleaned = false
  await assert.rejects(
    verifyStack(
      stack,
      () => assert.fail(),
      (_, args, options) => {
        if (args.includes('up')) {
          controller.abort()
          return Promise.reject(new Error('Interrupted startup'))
        }
        if (args.includes('down')) {
          assert.equal(options?.signal, undefined)
          cleaned = args.includes('--volumes')
          return Promise.reject(new Error('Cleanup failed'))
        }
        return Promise.resolve()
      }
    ),
    /Interrupted startup/
  )
  assert.ok(cleaned)
  assert.equal(report.mock.callCount(), 1)
})
