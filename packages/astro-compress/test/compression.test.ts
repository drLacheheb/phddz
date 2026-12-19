import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import zlib from 'node:zlib'

import { createCompressApp } from '../src/fastify/server.ts'
import type { WebResponseRenderer } from '../src/node/types.ts'

const LARGE_HTML = `<!doctype html><html><body>${'PhDDZ '.repeat(300)}</body></html>`

function decompressBody(body: Buffer, encoding: 'br' | 'gzip'): string {
  return encoding === 'br'
    ? zlib.brotliDecompressSync(body).toString('utf8')
    : zlib.gunzipSync(body).toString('utf8')
}

async function withCompressApp(
  renderResponse: WebResponseRenderer,
  run: (app: Awaited<ReturnType<typeof createCompressApp>>) => Promise<void>
): Promise<void> {
  const clientDir = await mkdtemp(path.join(tmpdir(), 'phddz-compress-'))
  const app = await createCompressApp({ clientDir, renderResponse })
  try {
    await run(app)
  } finally {
    await app.close()
    await rm(clientDir, { recursive: true, force: true })
  }
}

await test('compresses eligible SSR responses with br and gzip while preserving Vary and headers', async () => {
  await withCompressApp(
    (req) =>
      Promise.resolve(
        new Response(LARGE_HTML, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'public, max-age=0, s-maxage=300',
            Vary: 'Cookie',
            'X-Method': req.method ?? ''
          }
        })
      ),
    async (app) => {
      for (const [acceptEncoding, expected] of [
        ['gzip, deflate, br, zstd', 'br'],
        ['gzip, deflate', 'gzip'],
        ['br;q=0, gzip;q=1', 'gzip'],
        ['br;q=0.2, gzip;q=0.9', 'gzip']
      ] as const) {
        const res = await app.inject({
          method: 'GET',
          url: '/exams',
          headers: { 'accept-encoding': acceptEncoding }
        })
        assert.equal(res.statusCode, 200)
        assert.equal(res.headers['content-encoding'], expected)
        assert.equal(res.headers['content-length'], undefined)
        assert.match(String(res.headers.vary), /cookie/i)
        assert.match(String(res.headers.vary), /accept-encoding/i)
        assert.equal(res.headers['cache-control'], 'public, max-age=0, s-maxage=300')
        assert.equal(decompressBody(res.rawPayload, expected), LARGE_HTML)
      }

      const postRes = await app.inject({
        method: 'POST',
        url: '/submit',
        headers: { 'accept-encoding': 'br' }
      })
      assert.equal(postRes.statusCode, 200)
      assert.equal(postRes.headers['content-encoding'], 'br')
      assert.equal(postRes.headers['x-method'], 'POST')
      assert.equal(decompressBody(postRes.rawPayload, 'br'), LARGE_HTML)
    }
  )
})

await test('leaves SSR responses uncompressed when client requests identity', async () => {
  await withCompressApp(
    () =>
      Promise.resolve(
        new Response(LARGE_HTML, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            Vary: 'Cookie'
          }
        })
      ),
    async (app) => {
      const res = await app.inject({
        method: 'GET',
        url: '/',
        headers: { 'accept-encoding': 'identity' }
      })
      assert.equal(res.statusCode, 200)
      assert.equal(res.headers['content-encoding'], undefined)
      assert.match(String(res.headers.vary), /cookie/i)
      assert.match(String(res.headers.vary), /accept-encoding/i)
      assert.equal(res.body, LARGE_HTML)
    }
  )
})

await test('passes multipart/form-data and JSON bodies through to Astro SSR untouched', async () => {
  await withCompressApp(
    async (req) => {
      const chunks: Buffer[] = []
      for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : Buffer.from(chunk))
      }
      return new Response(Buffer.concat(chunks).toString('utf8'), {
        status: 201,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      })
    },
    async (app) => {
      const res = await app.inject({
        method: 'POST',
        url: '/api/submissions',
        headers: { 'content-type': 'multipart/form-data; boundary=phddz' },
        payload: '--phddz\r\nContent-Disposition: form-data; name="note"\r\n\r\nhi\r\n--phddz--'
      })
      assert.equal(res.statusCode, 201)
      assert.match(res.body, /name="note"/)
    }
  )
})

const SKIP_RESPONSE_FACTORIES: Readonly<Record<string, () => Response>> = {
  '/head': () =>
    new Response(LARGE_HTML, {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': '2048' }
    }),
  '/file.pdf': () =>
    new Response('%PDF-1.7\n'.repeat(250), {
      status: 200,
      headers: { 'Content-Type': 'application/pdf', 'Content-Length': '2250' }
    }),
  '/partial': () =>
    new Response('%PDF-1.7', {
      status: 206,
      headers: { 'Content-Type': 'text/plain', 'Content-Length': '8' }
    }),
  '/unchanged': () =>
    new Response(null, { status: 304, headers: { 'Content-Type': 'application/xml' } }),
  '/preencoded': () =>
    new Response(LARGE_HTML, {
      status: 200,
      headers: { 'Content-Type': 'text/html', 'Content-Encoding': 'br' }
    }),
  '/no-transform': () =>
    new Response(LARGE_HTML, {
      status: 200,
      headers: { 'Content-Type': 'text/html', 'Cache-Control': 'public, no-transform' }
    }),
  '/tiny': () =>
    new Response('{"status":"ok"}', {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Content-Length': '15' }
    })
}

await test('skips compression for HEAD, 206 partial, 304, PDF, encoded, no-transform, and tiny JSON', async () => {
  await withCompressApp(
    (req) => {
      const factory = req.url ? SKIP_RESPONSE_FACTORIES[req.url] : undefined
      return Promise.resolve(factory ? factory() : new Response('missing', { status: 404 }))
    },
    async (app) => {
      const head = await app.inject({
        method: 'HEAD',
        url: '/head',
        headers: { 'accept-encoding': 'br, gzip' }
      })
      assert.equal(head.headers['content-encoding'], undefined)
      assert.equal(head.rawPayload.length, 0)

      for (const [url, expectedEncoding] of [
        ['/file.pdf', undefined],
        ['/partial', undefined],
        ['/unchanged', undefined],
        ['/preencoded', 'br'],
        ['/no-transform', undefined],
        ['/tiny', undefined]
      ] as const) {
        const res = await app.inject({
          method: 'GET',
          url,
          headers: { 'accept-encoding': 'br, gzip' }
        })
        assert.equal(
          res.headers['content-encoding'],
          expectedEncoding,
          `unexpected encoding for ${url}`
        )
      }
    }
  )
})
