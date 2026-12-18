import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer, type RequestListener } from 'node:http'
import process from 'node:process'
import { test, type TestContext } from 'node:test'

import { CommandError, runCommand } from '../helpers/run-command.ts'
import { waitForUrl } from '../helpers/wait-for-url.ts'

await test('passes arguments literally and supplies the requested environment', async () => {
  await runCommand(
    process.execPath,
    ['-e', 'if (process.argv[1] !== process.env.EXPECTED) process.exit(1)', 'a b $HOME'],
    { env: { ...process.env, EXPECTED: 'a b $HOME' } }
  )
})

await test('reports a nonzero exit without including arguments', async () => {
  await assert.rejects(
    runCommand(process.execPath, ['-e', 'process.exit(7)', 'sensitive-value']),
    (error: unknown) => {
      assert.ok(error instanceof CommandError)
      assert.equal(error.code, 7)
      assert.doesNotMatch(error.message, /sensitive-value/)
      return true
    }
  )
})

await test('reports an unavailable executable', async () => {
  await assert.rejects(runCommand('phddz-nonexistent-command', []), { code: 'ENOENT' })
})

const longRunning = ['-e', 'setInterval(() => {}, 1000)']

await test('terminates a command at its deadline', async () => {
  await assert.rejects(runCommand(process.execPath, longRunning, { timeoutMs: 50 }), {
    name: 'TimeoutError'
  })
})

await test('waits for cancellation of a running command and retains the reason', async () => {
  const controller = new AbortController()
  const command = runCommand(process.execPath, longRunning, { signal: controller.signal })
  controller.abort(new Error('Cancelled by test'))
  await assert.rejects(command, /Cancelled by test/)
})

async function serve(context: TestContext, listener: RequestListener) {
  const server = createServer(listener)
  context.after(() => {
    server.close()
    server.closeAllConnections()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return `http://127.0.0.1:${String(address.port)}`
}

await test('retries an unavailable HTTP service until a successful response', async (context) => {
  let attempts = 0
  const url = await serve(context, (_, response) => {
    attempts++
    response.writeHead(attempts === 1 ? 503 : 200).end()
  })
  await waitForUrl(url, { intervalMs: 1 })
  assert.equal(attempts, 2)
})

await test('enforces an overall deadline even when a request stalls', async (context) => {
  const url = await serve(context, () => undefined)
  await assert.rejects(waitForUrl(url, { timeoutMs: 100 }), /Timed out waiting for http:/)
})

await test('retries a stalled request within the overall deadline', async (context) => {
  let attempts = 0
  const url = await serve(context, (_, response) => {
    attempts++
    if (attempts > 1) {
      response.end()
    }
  })
  await waitForUrl(url, { requestTimeoutMs: 150, timeoutMs: 3000, intervalMs: 1 })
  assert.ok(attempts >= 2)
})

await test('cancelling a readiness check interrupts an in-flight request', async (context) => {
  const controller = new AbortController()
  const url = await serve(context, () => {
    controller.abort(new Error('Stopping server'))
  })
  await assert.rejects(waitForUrl(url, { signal: controller.signal }), /Stopping server/)
})
