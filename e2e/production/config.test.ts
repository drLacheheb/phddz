import assert from 'node:assert/strict'
import { test } from 'node:test'

import { adminUrl, createProductionConfig, studentUrl } from './config.ts'
import { createContainers } from './containers.ts'
import { admin, api, database, student } from './services.ts'

await test('defaults to Docker and isolates each network', () => {
  const first = createProductionConfig()
  assert.equal(first.engine, 'docker')
  assert.notEqual(first.network, createProductionConfig().network)
})

await test('rejects an unknown container engine before executing commands', () => {
  assert.throws(() => createProductionConfig('unknown'), /CONTAINER_ENGINE/)
})

await test('a missing CI archive fails without rebuilding or pulling a replacement', async () => {
  const calls: string[][] = []
  const config = createProductionConfig('docker', true)
  const client = createContainers(config, new AbortController().signal, (command, args) => {
    calls.push([command, ...args])
    return Promise.reject(new Error('Missing archive'))
  })
  await assert.rejects(client.prepareImage('api'), /Missing archive/)
  assert.deepEqual(calls, [['docker', 'image', 'load', '--input', 'dist/api.tar']])
})

await test('publishes only the two loopback ports used by the browser suite', () => {
  assert.equal(adminUrl, 'http://127.0.0.1:4183')
  assert.equal(studentUrl, 'http://127.0.0.1:4332')
  assert.equal(api.environment?.ALLOWED_ORIGINS, `${adminUrl},${studentUrl}`)
  assert.equal(student.environment?.PUBLIC_SITE_URL, studentUrl)
  assert.equal(api.publish, undefined)
  assert.equal(database.publish, undefined)
})

for (const engine of ['docker', 'podman']) {
  await test(`${engine} forwards service settings without exposing credentials in arguments`, async () => {
    const config = createProductionConfig(engine)
    const client = createContainers(
      config,
      new AbortController().signal,
      (command, args, options) => {
        assert.equal(command, engine)
        assert.ok(args.includes(`${config.network}-api`))
        assert.ok(args.includes('BETTER_AUTH_SECRET'))
        const secret = options?.env?.BETTER_AUTH_SECRET
        assert.ok(secret)
        assert.ok(!args.join(' ').includes(secret))
        return Promise.resolve()
      }
    )
    await client.start(api)
  })

  await test(`${engine} binds both frontends to localhost`, async () => {
    const ports: (string | undefined)[] = []
    const config = createProductionConfig(engine)
    const client = createContainers(config, new AbortController().signal, (_, args) => {
      assert.ok(args.includes('--pull=never'))
      ports.push(args[args.indexOf('-p') + 1])
      return Promise.resolve()
    })
    await client.start(admin)
    await client.start(student)
    assert.deepEqual(ports, ['127.0.0.1:4183:8080', '127.0.0.1:4332:4321'])
  })
}
