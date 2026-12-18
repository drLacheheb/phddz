import process from 'node:process'

import { expect, type Page } from '@playwright/test'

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

if (process.env.PDF_PRODUCTION) {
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
