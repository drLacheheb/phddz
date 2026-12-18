import assert from 'node:assert/strict'
import { test } from 'node:test'

import { adminUrl, studentUrl } from './config.ts'
import type { createContainers } from './containers.ts'
import { createEnvironment, withProductionEnvironment } from './environment.ts'

const teardown = ['remove student', 'remove admin', 'remove api', 'remove db', 'remove network']

function scenario(...failures: string[]) {
  const controller = new AbortController()
  const events: string[] = []
  function record(event: string) {
    events.push(event)
    return failures.includes(event) ? Promise.reject(new Error(event)) : Promise.resolve()
  }
  const containers: ReturnType<typeof createContainers> = {
    checkEngine: () => record('engine'),
    prepareImage: (name) => record(`build ${name}`),
    createNetwork: () => record('network'),
    start: (service) => record(`start ${service.name}`),
    checkDatabase: () => record('database ready'),
    validateNginx: () => record('nginx'),
    logs: (name) => record(`logs ${name}`),
    remove: (name) => record(`remove ${name}`),
    removeNetwork: () => record('remove network')
  }
  const environment = createEnvironment(containers, controller.signal, record)
  const run = () => withProductionEnvironment(environment, () => record('verify'))
  return { controller, events, environment, run }
}

await test('verifies PostgreSQL, both HTTP endpoints and nginx before running the suite', async () => {
  const { run, events, environment } = scenario()
  await run()
  await environment.cleanup()
  assert.deepEqual(events, [
    'engine',
    'build api',
    'build admin',
    'build student',
    'network',
    'start db',
    'database ready',
    'start api',
    'start admin',
    'start student',
    `${adminUrl}/api/health`,
    `${studentUrl}/robots.txt`,
    'nginx',
    'verify',
    ...teardown
  ])
})

await test('leaves unrelated resources alone when network creation fails', async () => {
  const { run, events } = scenario('network')
  await assert.rejects(run(), /network/)
  assert.deepEqual(events, ['engine', 'build api', 'build admin', 'build student', 'network'])
})

await test('a failed build stops before any network or container operations', async () => {
  const { run, events } = scenario('build admin')
  await assert.rejects(run(), /build admin/)
  assert.deepEqual(events, ['engine', 'build api', 'build admin'])
})

await test('partial startup collects logs and removes only attempted services', async () => {
  const { run, events } = scenario('start api')
  await assert.rejects(run(), /start api/)
  assert.deepEqual(events.slice(-5), [
    'logs db',
    'logs api',
    'remove api',
    'remove db',
    'remove network'
  ])
  assert.ok(!events.includes('start admin'))
})

await test('a database check failure prevents application startup', async () => {
  const { run, events } = scenario('database ready')
  await assert.rejects(run(), /database ready/)
  assert.deepEqual(events.slice(-3), ['logs db', 'remove db', 'remove network'])
  assert.ok(!events.includes('start api'))
})

await test('failed diagnostics preserve the readiness error and remaining logs', async (context) => {
  const report = context.mock.method(console, 'warn', () => undefined)
  const { run, events } = scenario(`${adminUrl}/api/health`, 'logs api')
  await assert.rejects(run(), /api\/health/)
  assert.equal(report.mock.callCount(), 1)
  assert.deepEqual(events.slice(-7), ['logs admin', 'logs student', ...teardown])
  assert.ok(!events.includes('nginx'))
})

await test('a failed nginx check collects logs and skips browser verification', async () => {
  const { run, events } = scenario('nginx')
  await assert.rejects(run(), /nginx/)
  assert.ok(!events.includes('verify'))
  assert.deepEqual(events.slice(-9), [
    'logs db',
    'logs api',
    'logs admin',
    'logs student',
    ...teardown
  ])
})

await test('cleanup continues after a removal fails and reports the failure', async () => {
  const { run, events } = scenario('remove admin')
  await assert.rejects(run(), AggregateError)
  assert.deepEqual(events.slice(-5), teardown)
})

await test('cleanup failures preserve the original verification error', async (context) => {
  const report = context.mock.method(console, 'error', () => undefined)
  const { run, events } = scenario('verify', 'remove admin')
  await assert.rejects(run(), /verify/)
  assert.equal(report.mock.callCount(), 1)
  assert.deepEqual(events.slice(-5), teardown)
})

await test('interrupted verification releases the entire environment', async () => {
  const { environment, controller, events } = scenario()
  const verification = withProductionEnvironment(environment, () => {
    controller.abort(new Error('Interrupted'))
    controller.signal.throwIfAborted()
    return Promise.resolve()
  })
  await assert.rejects(verification, /Interrupted/)
  assert.deepEqual(events.slice(-5), teardown)
})
