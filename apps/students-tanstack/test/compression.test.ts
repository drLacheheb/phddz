import assert from 'node:assert/strict'
import { DecompressionStream, type ReadableStream as NodeStream } from 'node:stream/web'
import { test } from 'node:test'

import {
  isCompressionEligibleResponse,
  mergeVaryAcceptEncoding,
  negotiateAcceptEncoding
} from '../src/lib/compression-policy.ts'
import { compressBody } from '../src/lib/compression-stream.server.ts'

await test('negotiates weighted encodings and respects explicit exclusions', () => {
  assert.equal(negotiateAcceptEncoding(null), null)
  assert.equal(negotiateAcceptEncoding('gzip, br'), 'br')
  assert.equal(negotiateAcceptEncoding('BR;q=0.5, gzip'), 'gzip')
  assert.equal(negotiateAcceptEncoding('br;q=0, *'), 'gzip')
  assert.equal(negotiateAcceptEncoding('gzip;q=0, br;q=0, *'), null)
  assert.equal(negotiateAcceptEncoding('identity, gzip;q=0.5'), null)
  assert.equal(mergeVaryAcceptEncoding('Cookie'), 'Cookie, Accept-Encoding')
  assert.equal(mergeVaryAcceptEncoding('cookie, accept-encoding'), 'cookie, accept-encoding')
})

await test('leaves PDFs, partial responses and existing encodings alone', () => {
  const headers = { 'content-type': 'text/html' }
  for (const status of [204, 206, 304]) {
    assert.equal(
      isCompressionEligibleResponse('GET', new Response(null, { headers, status })),
      false
    )
  }
  const html = new Response('hello', { headers })
  assert.equal(isCompressionEligibleResponse('GET', html), true)
  assert.equal(isCompressionEligibleResponse('HEAD', html), false)
  for (const [name, value] of [
    ['content-type', 'application/pdf'],
    ['content-encoding', 'br'],
    ['cache-control', 'private, no-transform']
  ] as const) {
    assert.equal(isCompressionEligibleResponse('GET', html, new Headers({ [name]: value })), false)
  }
})

for (const encoding of ['br', 'gzip'] as const) {
  await test(
    `${encoding} makes HTML readable before the rest of SSR arrives`,
    { timeout: 2000 },
    async () => {
      const source = new TransformStream<Uint8Array, Uint8Array>()
      const writer = source.writable.getWriter()
      const prefix = Buffer.from('<main>' + 'SSR text '.repeat(650))
      const compressed = compressBody(encoding, [prefix], source.readable.getReader())
      const reader = (compressed as NodeStream<ArrayBuffer | ArrayBufferView<ArrayBuffer>>)
        .pipeThrough(new DecompressionStream(encoding === 'br' ? 'brotli' : 'gzip'))
        .getReader()
      const first = await reader.read()
      assert.ok(first.value?.length)
      const chunks = [first.value]
      await writer.write(Buffer.from('</main>'))
      await writer.close()
      for (;;) {
        const { value, done } = await reader.read()
        if (done) {
          break
        }
        chunks.push(value)
      }
      assert.equal(Buffer.concat(chunks).toString(), `${prefix.toString()}</main>`)
    }
  )
}

await test('cancelling a compressed response stops the source', { timeout: 2000 }, async () => {
  const source = new TransformStream<Uint8Array, Uint8Array>()
  const closed = source.writable.getWriter().closed
  const output = compressBody('br', [Buffer.alloc(1024)], source.readable.getReader())
  await output.cancel()
  await assert.rejects(closed)
})

await test('source errors reach the compressed response reader', async () => {
  const source = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.error(new Error('SSR interrupted'))
    }
  })
  const output = compressBody('gzip', [Buffer.alloc(1024)], source.getReader())
  await assert.rejects(new Response(output).arrayBuffer(), /SSR interrupted/)
})
