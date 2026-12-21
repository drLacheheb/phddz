import process from 'node:process'

import { expect, type Page } from '@playwright/test'

import { examPdf } from './fixtures'
import { openScan, readPage } from './pages'
import { admin, student } from './seed'
import { test } from './test'

async function verifyAssets(page: Page, app: string, urls: { workerUrl: string; wasm: string[] }) {
  const { workerUrl, wasm } = urls
  for (const asset of [workerUrl, ...wasm]) {
    const response = await page.request.get(asset)
    expect(response.status()).toBe(200)
    expect(response.headers()['content-type']).toMatch(
      asset.endsWith('wasm') ? /^application\/wasm/ : /javascript/
    )
    expect(response.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
    if (app === student) {
      expect(response.headers()['content-encoding']).toMatch(/^(br|gzip)$/)
    }
    if (app === admin) {
      expect(response.headers()['x-content-type-options']).toBe('nosniff')
      expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow')
      if (asset === workerUrl) {
        expect(response.headers()['content-type']).toMatch(/^text\/javascript/)
        expect(response.headers()['content-encoding']).toBe('gzip')
      }
    }
  }
}

function normalizeSsrTimestamps(html: string): string {
  return html.replace(/\b(u|dehydratedAt|dataUpdatedAt):\d+/g, '$1:0')
}

if (process.env.PDF_PRODUCTION) {
  test('Student negotiates Brotli and gzip without changing HTML, locale or asset caching', async ({
    request
  }) => {
    const home = (encoding: string) =>
      fetch(student, { headers: { Cookie: 'phddz-lang=ar', 'Accept-Encoding': encoding } })
    const plain = await home('identity')
    expect(plain.headers.get('content-encoding')).toBeNull()
    const html = await plain.text()
    expect(html).toContain('lang="ar"')

    for (const encoding of ['gzip', 'br'] as const) {
      const compressed = await home(encoding)
      expect(compressed.headers.get('content-encoding')).toBe(encoding)
      expect(compressed.headers.get('vary')).toMatch(/cookie/i)
      expect(compressed.headers.get('vary')).toMatch(/accept-encoding/i)
      expect(compressed.headers.get('cache-control')).toContain('s-maxage=300')
      expect(normalizeSsrTimestamps(await compressed.text())).toBe(normalizeSsrTimestamps(html))
    }

    const css = /\/assets\/[\w.-]+\.css/.exec(html)?.[0]
    expect(css).toBeTruthy()
    const asset = await request.get(student + String(css))
    expect(asset.status()).toBe(200)
    expect(asset.headers()['content-encoding']).toMatch(/^(br|gzip)$/)
    expect(asset.headers()['cache-control']).toContain('immutable')
  })

  test('Student preserves PDF lengths, validators and range responses', async ({
    request,
    pdf
  }) => {
    const url = `${student}/api/exams/${pdf.id}/file`
    const head = await request.head(url)
    expect(head.status()).toBe(200)
    expect(head.headers()['content-length']).toBe(String(pdf.size))
    expect(head.headers()['accept-ranges']).toBe('bytes')
    const etag = head.headers().etag ?? ''
    expect(etag).toBeTruthy()
    const unchanged = await request.get(url, { headers: { 'If-None-Match': etag } })
    expect(unchanged.status()).toBe(304)
    const range = { Range: 'bytes=0-7' }
    const partial = await request.get(url, { headers: { ...range, 'If-Range': etag } })
    expect(partial.status()).toBe(206)
    expect(partial.headers()['content-length']).toBe('8')
    expect(partial.headers()['content-encoding']).toBeUndefined()
    expect(partial.headers()['content-range']).toBe(`bytes 0-7/${String(pdf.size)}`)
    expect(await partial.text()).toBe('%PDF-1.7')
    const full = await request.get(url, { headers: { ...range, 'If-Range': '"stale"' } })
    expect(full.status()).toBe(200)
    expect(full.headers()['content-encoding']).toBeUndefined()
    expect(await full.body()).toEqual(examPdf())
    const invalid = await request.get(url, { headers: { Range: `bytes=${String(pdf.size)}-` } })
    expect(invalid.status()).toBe(416)
    expect(invalid.headers()['content-range']).toBe(`bytes */${String(pdf.size)}`)
  })

  test('Student accepts a full-size multipart submission with its public Origin', async () => {
    const size = 25 * 1024 * 1024
    const form = new FormData()
    form.set('mode', 'files')
    const pdf = examPdf()
    const file = new Blob([new Uint8Array(pdf), new Uint8Array(size - pdf.length)], {
      type: 'application/pdf'
    })
    form.append('files', file, 'first.pdf')
    form.append('files', file, 'second.pdf')
    const response = await fetch(`${student}/api/submissions`, {
      method: 'POST',
      headers: { Origin: student },
      body: form
    })
    expect(response.status).toBe(201)
    const receipt = (await response.json()) as { files: { fileSizeBytes: number }[] }
    expect(receipt.files.map((entry) => entry.fileSizeBytes)).toEqual([size, size])
  })

  for (const app of [student, admin]) {
    test(`serves versioned local PDF resources through ${app}`, async ({ page, pdf }) => {
      if (app === admin) {
        await page.context().addCookies(pdf.cookies)
      }

      const { assets, worker } = await openScan(page, app, pdf.id)
      for (const number of [1, 2, 3, 4]) {
        await readPage(page, number)
      }
      expect(assets.some((url) => url.endsWith('openjpeg.wasm'))).toBe(true)
      expect(assets.some((url) => url.endsWith('jbig2.wasm'))).toBe(true)
      const workerUrl = new URL((await worker).url(), page.url()).href
      expect(new URL(workerUrl).origin).toBe(app)

      const wasm = assets.filter((url) => url.endsWith('.wasm'))
      const resources = new URL('../', wasm[0])
      expect(resources.pathname).toMatch(/\/pdfjs\/\d+\.\d+\.\d+\/$/)

      await verifyAssets(page, app, { workerUrl, wasm })
      for (const name of [
        'wasm/openjpeg_nowasm_fallback.js',
        'wasm/jbig2_nowasm_fallback.js',
        'wasm/qcms_bg.wasm',
        'standard_fonts/FoxitSerif.pfb',
        'cmaps/Adobe-Japan1-UCS2.bcmap',
        'iccs/CGATS001Compat-v2-micro.icc',
        'LICENSE'
      ]) {
        const response = await page.request.get(new URL(name, resources).href)
        expect(response.status(), name).toBe(200)
        expect(response.headers()['cache-control'], name).toContain('immutable')
      }
      const missing = await page.request.get(`${workerUrl}.absent.mjs`)
      expect(missing.status()).toBe(404)
      expect(missing.headers()['cache-control'] ?? '').not.toContain('immutable')
    })
  }

  test('Admin revalidates unversioned assets and prevents caching missing workers', async ({
    adminPage: page,
    pdf
  }) => {
    const { worker } = await openScan(page, admin, pdf.id)
    const workerUrl = new URL((await worker).url(), page.url()).href
    const missing = await page.request.get(`${workerUrl}.absent.mjs`)
    expect(missing.status()).toBe(404)
    expect(missing.headers()['cache-control']).toBe('no-store')
    for (const path of ['/index.html', '/logo.svg']) {
      const res = await page.request.get(admin + path)
      expect(res.status()).toBe(200)
      expect(res.headers()['cache-control']).toBe('no-cache')
    }
  })
}
