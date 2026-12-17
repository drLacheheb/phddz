import process from 'node:process'

import { type BrowserContext, expect, type Page, test } from '@playwright/test'

import { examPdf, lockedPdf } from './fixtures'
import { admin, seed, student } from './seed'
import { checkAdminTransition, checkReducedMotion } from './transitions'

// Headless Chromium normally hides scrollbars, masking shifts on desktop.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

let id: string
let cookies: Awaited<ReturnType<BrowserContext['cookies']>>
test.beforeAll(async ({ request }) => {
  id = await seed(request)
  cookies = (await request.storageState()).cookies
})

async function readPage(page: Page, number: number) {
  const slot = page.locator(`[data-pdf-page="${String(number)}"]`)
  await slot.evaluate((el) => {
    el.scrollIntoView({ block: 'center' })
  })
  const canvas = slot.locator('canvas')
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 15000 })
  return canvas
}

for (const app of [student, admin]) {
  test(`renders scans through ${app}`, async ({ page }) => {
    if (app === admin) await page.context().addCookies(cookies)
    const assets: string[] = []
    page.on('request', (req) => {
      if (/\/pdfjs\/|\/pdf[.-](worker|[\w-]+\.js)/.test(req.url())) assets.push(req.url())
    })
    await page.goto(app === admin ? `${admin}/exams` : `${student}/exams/${id}`)
    const trigger = page.getByRole('button', { name: /^Preview/ }).first()
    await expect(trigger).toBeVisible()
    expect(assets).toEqual([])
    const worker = page.waitForEvent('worker', (w) => w.url().includes('pdf.worker'))
    await trigger.click()
    for (const number of [1, 2, 3, 4]) {
      const canvas = await readPage(page, number)
      const ink = await canvas.evaluate((el) => {
        const c = el as HTMLCanvasElement
        const context = c.getContext('2d')
        if (!context) throw new Error('Canvas context unavailable')
        const pixels = context.getImageData(0, 0, c.width, c.height).data
        let count = 0
        for (let i = 0; i < pixels.length; i += 4) {
          if (Number(pixels[i]) < 100 && Number(pixels[i + 3]) > 200) count++
        }
        return count / (c.width * c.height)
      })
      expect(ink, `page ${String(number)} dark fraction`).toBeGreaterThan(
        number === 4 ? 0.001 : 0.03
      )
      expect(ink).toBeLessThan(0.1)
    }
    expect(assets.some((url) => url.endsWith('openjpeg.wasm'))).toBe(true)
    expect(assets.some((url) => url.endsWith('jbig2.wasm'))).toBe(true)
    const workerUrl = new URL((await worker).url(), page.url()).href
    expect(new URL(workerUrl).origin).toBe(app)
    const file = await page.locator('[data-pdf-src]').getAttribute('data-pdf-src')
    const partial = await page.request.get(app + String(file), { headers: { Range: 'bytes=0-7' } })
    expect(partial.status()).toBe(206)
    expect(partial.headers()['content-range']).toMatch(/^bytes 0-7\/\d+$/)
    expect(partial.headers()['x-content-type-options']).toBe('nosniff')
    expect(await partial.text()).toBe('%PDF-1.7')
    if (app === admin) expect(partial.headers()['cache-control']).toBe('private, no-cache')
    if (process.env.PDF_PRODUCTION) {
      const wasm = assets.filter((url) => url.endsWith('.wasm'))
      const resources = new URL('../', wasm[0])
      expect(resources.pathname).toMatch(/\/pdfjs\/\d+\.\d+\.\d+\/$/)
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
      if (app === admin) {
        expect(missing.headers()['cache-control']).toBe('no-store')
        for (const path of ['/index.html', '/logo.svg']) {
          const res = await page.request.get(admin + path)
          expect(res.headers()['cache-control']).toBe('no-cache')
        }
      }
    }
  })
}

test('Admin keeps the background, page and backdrop stable throughout preview', async ({
  page
}) => {
  await page.context().addCookies(cookies)
  await checkAdminTransition(page)
})

test('reduced motion skips all preview fades and Back releases the document', async ({ page }) => {
  await checkReducedMotion(page, id)
})

test('reports expired admin access and preserves the exam list', async ({ page }) => {
  await page.context().addCookies(cookies)
  await page.route('**/api/admin/exams/*/file', (route) => route.fulfill({ status: 401 }))
  await page.goto(`${admin}/exams`)
  const open = page.getByRole('button', { name: /^Preview/ }).first()
  await open.click()
  await expect(page.getByRole('alert')).toContainText('sign in again')
  await page.keyboard.press('Escape')
  await expect(open).toBeVisible()
})

test('long document scrolling and resize', async ({ page }) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.route('**/files/exams/**', (route) =>
    route.fulfill({ body: examPdf(100), contentType: 'application/pdf' })
  )
  await page.goto(`${student}/exams/${id}`)
  const start = Date.now()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const first = await (await readPage(page, 1)).elementHandle()
  console.info('First paint (ms)', Date.now() - start)
  for (const n of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 75, 100, 50]) await readPage(page, n)
  const canvases = page.locator('[data-pdf-page] canvas')
  console.info(
    'Attached canvas bytes',
    await canvases.evaluateAll((nodes) =>
      nodes.reduce(
        (sum, c) => sum + (c as HTMLCanvasElement).width * (c as HTMLCanvasElement).height * 4,
        0
      )
    )
  )
  expect(await canvases.count()).toBeLessThanOrEqual(5)
  expect(await first.evaluate((el) => (el as HTMLCanvasElement).width)).toBe(0)
  await page.setViewportSize({ width: 800, height: 360 })
  const rotated = page.locator('[data-pdf-page="50"] canvas')
  await expect(rotated).toHaveCSS('opacity', '1')
  await expect.poll(() => rotated.evaluate((el) => el.clientWidth)).toBeGreaterThan(700)
  await expect(rotated).toBeInViewport()
  expect(await canvases.count()).toBeLessThanOrEqual(7)
  await readPage(page, 1)
  await page.getByRole('button', { name: 'Close preview' }).click()
  await expect(canvases).toHaveCount(0)
})

test('retries one failed page without reloading the document', async ({ page }) => {
  await page.goto(`${student}/exams/${id}`)
  await page.evaluate(() => {
    const prototype = HTMLCanvasElement.prototype
    const width = Object.getOwnPropertyDescriptor(prototype, 'width')
    if (!width?.set) throw new Error('Missing canvas width setter')
    Object.defineProperty(prototype, 'width', {
      ...width,
      set(this: HTMLCanvasElement, value: number) {
        if (this.closest('[data-pdf-page="2"]')) {
          Object.defineProperty(prototype, 'width', width)
          throw new Error('Simulated canvas allocation failure')
        }
        width.set?.call(this, value)
      }
    })
  })
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const first = await (await readPage(page, 1)).elementHandle()
  const failed = page.locator('[data-pdf-page="2"]').getByRole('alert')
  await expect(failed).toContainText('Unable to display this page.')
  await failed.getByRole('button', { name: 'Try again' }).click()
  await readPage(page, 2)
  expect(await first.evaluate((el) => el.isConnected)).toBe(true)
})

test('recovers from interrupted, invalid and locked PDFs', async ({ page }) => {
  await page.goto(`${student}/exams/${id}`)
  let attempt = 0
  await page.route('**/files/exams/**', (route) => {
    attempt++
    if (attempt === 1) return route.abort('connectionfailed')
    if (attempt === 2)
      return route.fulfill({ body: '%PDF-1.7\nbroken', contentType: 'application/pdf' })
    if (attempt === 3) return route.fulfill({ body: lockedPdf(), contentType: 'application/pdf' })
    return route.continue()
  })
  const open = page.getByRole('button', { name: 'Preview', exact: true })
  await open.click()
  const retry = page.getByRole('button', { name: 'Try again' })
  await retry.click()
  await retry.click()
  await expect(page.getByText(/requires a password/)).toBeVisible()
  await page.keyboard.press('Escape')
  await open.click()
  await readPage(page, 1)
})

test('closing a pending preview releases its worker and permits reopening', async ({ page }) => {
  await page.goto(`${student}/exams/${id}`)
  const open = page.getByRole('button', { name: 'Preview', exact: true })
  const request = page.waitForEvent('request', (req) => req.url().includes('/files/exams/'))
  await page.route(
    '**/files/exams/**',
    async (route) => {
      await page.getByRole('button', { name: 'Close preview' }).click()
      await route.abort()
    },
    { times: 1 }
  )
  await open.click()
  await request
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect
    .poll(() => page.workers().filter((w) => w.url().includes('pdf.worker')).length)
    .toBe(0)
  await open.click()
  await readPage(page, 1)
})
