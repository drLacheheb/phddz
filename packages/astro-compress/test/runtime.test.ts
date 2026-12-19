import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import { createServer, IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { test, type TestContext } from 'node:test'

import { createAstroRequest } from '../src/astro/request.ts'
import { createCompressApp } from '../src/fastify/server.ts'
import { resolveClientAddress } from '../src/node/client-address.ts'
import { createNodeRequestListener } from '../src/node/node-listener.ts'
import { parseSiteOrigin } from '../src/policy/network.ts'

function incoming() {
  const socket = new Socket()
  Object.defineProperty(socket, 'remoteAddress', { value: '::ffff:192.0.2.1' })
  const req = new IncomingMessage(socket)
  req.method = 'POST'
  req.url = '/api/submissions'
  req.headers['x-forwarded-for'] = '192.0.2.9, 2001:db8::1'
  return req
}

await test('trusts only the current proxy peer and its last hop', async () => {
  const req = incoming()
  const proxy = 'dokploy-traefik'
  const peer = '192.0.2.1'
  assert.equal(await resolveClientAddress(req, undefined), peer)
  assert.equal(await resolveClientAddress(req, '192.0.2.2'), peer)
  assert.equal(await resolveClientAddress(req, proxy, () => Promise.reject(new Error())), peer)
  let address = peer
  const resolve = () => Promise.resolve([address])
  assert.equal(await resolveClientAddress(req, proxy, resolve), '2001:db8::1')
  address = '192.0.2.2'
  assert.equal(await resolveClientAddress(req, proxy, resolve), peer)
  req.headers['x-forwarded-for'] = '192.0.2.9, invalid'
  assert.equal(await resolveClientAddress(req, peer), peer)
})

await test('pins the runtime origin and keeps abort handling until response completion', () => {
  for (const invalid of [
    'ftp://example.org',
    'https://a:b@example.org',
    'https://example.org/path'
  ]) {
    assert.throws(() => parseSiteOrigin(invalid))
  }
  for (const origin of [
    'https://example.org',
    'https://example.org:8443',
    'http://localhost:4321'
  ]) {
    const req = incoming()
    const res = new ServerResponse(req)
    req.headers.host = 'untrusted.example'
    req.headers['x-forwarded-host'] = 'untrusted.example'
    req.headers['x-forwarded-proto'] = 'http'
    const request = createAstroRequest(req, res, {
      site: parseSiteOrigin(origin),
      bodySizeLimit: undefined
    })
    assert.equal(request.url, `${origin}/api/submissions`)
    assert.equal(request.headers.get('x-forwarded-for'), null)
    assert.equal(request.headers.get('x-forwarded-host'), null)
    req.emit('close')
    req.socket.emit('close')
    assert.equal(request.signal.aborted, true)
  }
})

async function listen(
  context: TestContext,
  listener: ReturnType<typeof createNodeRequestListener>
) {
  const server = createServer((req, res) => {
    void listener(req, res)
  })
  context.after(() => {
    server.close()
    server.closeAllConnections()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return `http://127.0.0.1:${String(address.port)}/exams`
}

await test('preview creates one application lazily across simultaneous requests', async (context) => {
  const factory = context.mock.fn(async () => {
    const app = await createCompressApp({
      clientDir: import.meta.dirname,
      renderResponse: () => Promise.resolve(new Response('hello'))
    })
    context.after(() => app.close())
    return app
  })
  const url = await listen(context, createNodeRequestListener(factory))
  assert.equal(factory.mock.callCount(), 0)
  const responses = await Promise.all([fetch(url), fetch(url)])
  assert.deepEqual(await Promise.all(responses.map((r) => r.text())), ['hello', 'hello'])
  assert.equal(factory.mock.callCount(), 1)
})

for (const encoding of ['br', 'gzip']) {
  await test(`flushes ${encoding} HTML before rendering resumes`, async (context) => {
    const gate = new EventEmitter()
    const shell = '<main>'.repeat(500)
    const app = await createCompressApp({
      clientDir: import.meta.dirname,
      renderResponse: () => {
        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            controller.enqueue(Buffer.from(shell))
            await once(gate, 'resume')
            controller.enqueue(Buffer.from('done'))
            controller.close()
          }
        })
        return Promise.resolve(new Response(stream, { headers: { 'Content-Type': 'text/html' } }))
      }
    })
    context.after(() => app.close())
    const url = await listen(
      context,
      createNodeRequestListener(() => Promise.resolve(app))
    )
    try {
      const response = await fetch(url, {
        headers: { 'Accept-Encoding': encoding },
        signal: AbortSignal.timeout(5000)
      })
      assert.equal(response.headers.get('content-encoding'), encoding)
      assert.ok(response.body)
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      const first = await reader.read()
      assert.ok(first.value && shell.startsWith(first.value))
      gate.emit('resume')
      let html = first.value
      for (let next = await reader.read(); !next.done; next = await reader.read()) {
        html += next.value
      }
      assert.equal(html, `${shell}done`)
    } finally {
      gate.emit('resume')
    }
  })
}
