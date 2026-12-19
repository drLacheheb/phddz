import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, stat, writeFile } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import zlib from 'node:zlib'

import { precompressStaticDir } from '../src/astro/precompress.ts'
import { createCompressApp } from '../src/fastify/server.ts'
import { createNodeRequestListener } from '../src/node/node-listener.ts'

const CSS_PAYLOAD = '.btn{display:flex;gap:8px;}\n'.repeat(120)

async function createSampleClientDir(): Promise<{ root: string; clientDir: string }> {
  const root = await mkdtemp(path.join(tmpdir(), 'phddz-static-'))
  const clientDir = path.join(root, 'client')
  await mkdir(path.join(clientDir, '_astro'), { recursive: true })
  await writeFile(path.join(root, 'secret.txt'), 'outside-secret', 'utf8')
  await writeFile(path.join(clientDir, '_astro/app.css'), CSS_PAYLOAD, 'utf8')
  await writeFile(path.join(clientDir, '_astro/tiny.js'), 'export const x=1;', 'utf8')
  await writeFile(
    path.join(clientDir, 'favicon.svg'),
    `<svg>${'<path/>'.repeat(250)}</svg>`,
    'utf8'
  )
  await writeFile(path.join(clientDir, 'logo.png'), Buffer.alloc(2048, 7))
  return { root, clientDir }
}

function sendRawPath(
  port: number,
  requestPath: string,
  options: { headers?: Record<string, string>; method?: string } = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: requestPath,
        method: options.method ?? 'GET',
        headers: options.headers
      },
      (res) => {
        const chunks: Buffer[] = []
        res.on('data', (chunk: Buffer) => chunks.push(chunk))
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks)
          })
        })
      }
    )
    req.on('error', reject)
    req.end()
  })
}

async function withTestServer(
  clientDir: string,
  run: (port: number) => Promise<void>
): Promise<void> {
  const fastifyPromise = createCompressApp({
    clientDir,
    renderResponse: (req) => Promise.resolve(new Response(`ssr:${req.url ?? ''}`))
  })
  const listener = createNodeRequestListener(() => fastifyPromise)
  const server = http.createServer((req, res) => {
    void listener(req, res)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') {
    throw new Error('Expected TCP port')
  }
  try {
    await run(address.port)
  } finally {
    server.close()
    await once(server, 'close')
    const fastify = await fastifyPromise
    await fastify.close()
  }
}

await test('precompresses only eligible assets >= 1024 B and ignores existing sidecars', async () => {
  const { root, clientDir } = await createSampleClientDir()
  try {
    const first = await precompressStaticDir(clientDir)
    const second = await precompressStaticDir(clientDir)

    assert.deepEqual(first, { totalFiles: 2, brotliFiles: 2, gzipFiles: 2 })
    assert.deepEqual(second, { totalFiles: 2, brotliFiles: 2, gzipFiles: 2 })
    assert.equal((await stat(path.join(clientDir, '_astro/app.css.br'))).isFile(), true)
    assert.equal((await stat(path.join(clientDir, '_astro/app.css.gz'))).isFile(), true)
    await assert.rejects(stat(path.join(clientDir, '_astro/tiny.js.br')))
    await assert.rejects(stat(path.join(clientDir, 'logo.png.br')))
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

await test('negotiates br, gzip, and identity for /_astro/* and public assets with proper ETags', async () => {
  const { root, clientDir } = await createSampleClientDir()
  await precompressStaticDir(clientDir)
  try {
    await withTestServer(clientDir, async (port) => {
      const br = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'gzip, br' }
      })
      assert.equal(br.status, 200)
      assert.equal(br.headers['content-encoding'], 'br')
      assert.equal(br.headers['cache-control'], 'public, max-age=31536000, immutable')
      assert.match(String(br.headers.vary), /accept-encoding/i)
      assert.equal(zlib.brotliDecompressSync(br.body).toString('utf8'), CSS_PAYLOAD)

      const gz = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'gzip' }
      })
      assert.equal(gz.headers['content-encoding'], 'gzip')
      assert.notEqual(gz.headers.etag, br.headers.etag)
      assert.equal(zlib.gunzipSync(gz.body).toString('utf8'), CSS_PAYLOAD)

      const plain = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'identity' }
      })
      assert.equal(plain.headers['content-encoding'], undefined)
      assert.match(String(plain.headers.vary), /accept-encoding/i)
      assert.equal(plain.body.toString('utf8'), CSS_PAYLOAD)

      const weighted = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'br;q=0, gzip;q=0.8' }
      })
      assert.equal(weighted.headers['content-encoding'], 'gzip')
      assert.equal(weighted.headers.etag, gz.headers.etag)

      const head = await sendRawPath(port, '/favicon.svg', {
        headers: { 'Accept-Encoding': 'br' },
        method: 'HEAD'
      })
      assert.equal(head.status, 200)
      assert.equal(head.headers['cache-control'], 'no-cache')
      assert.equal(head.headers['content-encoding'], 'br')
      assert.equal(head.body.length, 0)
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

await test('returns 304 on matching ETag and blocks direct sidecar or path traversal access', async () => {
  const { root, clientDir } = await createSampleClientDir()
  await precompressStaticDir(clientDir)
  try {
    await withTestServer(clientDir, async (port) => {
      const br = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'br' }
      })
      const etag = String(br.headers.etag)

      const notModified = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'br', 'If-None-Match': etag }
      })
      assert.equal(notModified.status, 304)
      assert.equal(notModified.body.length, 0)

      const mismatch = await sendRawPath(port, '/_astro/app.css', {
        headers: { 'Accept-Encoding': 'gzip', 'If-None-Match': etag }
      })
      assert.equal(mismatch.status, 200)
      assert.equal(mismatch.headers['content-encoding'], 'gzip')

      const directSidecar = await sendRawPath(port, '/_astro/app.css.br')
      assert.equal(directSidecar.body.toString('utf8'), 'ssr:/_astro/app.css.br')

      const traversal = await sendRawPath(port, '/../secret.txt')
      assert.notEqual(traversal.status, 200)
      assert.equal(traversal.body.toString('utf8').includes('outside-secret'), false)

      const badUri = await sendRawPath(port, '/%E0%A4%A')
      assert.equal(badUri.status, 400)
    })
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
