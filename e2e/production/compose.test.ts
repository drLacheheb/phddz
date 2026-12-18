import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createComposeEnvironment } from './compose.ts'
import { createProductionConfig } from './config.ts'
import { withProductionEnvironment } from './environment.ts'

await test('the prebuilt stack uses an isolated project and cleans up after failed startup', async () => {
  const config = createProductionConfig()
  const controller = new AbortController()
  const calls: string[] = []
  const environment = createComposeEnvironment(
    config,
    controller.signal,
    (engine, args, options) => {
      assert.equal(engine, 'docker')
      assert.deepEqual(args.slice(0, 9), [
        'compose',
        '--project-name',
        config.network,
        '--env-file',
        '/dev/null',
        '-f',
        'docker-compose.dokploy.yml',
        '-f',
        'e2e/production/compose.test.yml'
      ])
      assert.equal(options?.env?.S3_ENDPOINT, undefined)
      assert.equal(options?.env?.REDIS_URL, undefined)
      assert.equal(options?.env?.IMAGE_TAG, 'local')
      calls.push(args.slice(9).join(' '))
      if (args.includes('up')) {
        controller.abort()
        return Promise.reject(new Error('Failed startup'))
      }
      if (controller.signal.aborted) {
        assert.equal(options.signal, undefined)
      }
      return Promise.resolve()
    }
  )
  await assert.rejects(
    withProductionEnvironment(environment, () => assert.fail()),
    /Failed startup/
  )
  assert.deepEqual(calls, [
    'config --quiet',
    'up --detach --no-build --wait --wait-timeout 120',
    'logs --tail 80',
    'down --volumes --timeout 10'
  ])
})
