import { expect, type Locator } from '@playwright/test'

import { textPdf } from './fixtures'
import { openScan, readPage } from './pages'
import { admin, student } from './seed'
import { test } from './test'

async function inkCoverage(canvas: Locator) {
  return canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement
    const context = c.getContext('2d')
    if (!context) {
      throw new Error('Canvas context unavailable')
    }
    const pixels = context.getImageData(0, 0, c.width, c.height).data
    let count = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (Number(pixels[i]) < 100 && Number(pixels[i + 3]) > 200) {
        count++
      }
    }
    return count / (c.width * c.height)
  })
}

for (const app of [student, admin]) {
  test(`renders scanned pages through ${app}`, async ({ page, pdf }) => {
    if (app === admin) {
      await page.context().addCookies(pdf.cookies)
    }

    const { assets, worker } = await openScan(page, app, pdf.id)
    for (const number of [1, 2, 3, 4]) {
      const canvas = await readPage(page, number)

      const ink = await inkCoverage(canvas)
      expect(ink, `page ${String(number)} dark fraction`).toBeGreaterThan(
        number === 4 ? 0.001 : 0.03
      )
      expect(ink).toBeLessThan(0.1)
    }
    expect(assets.some((url) => url.endsWith('openjpeg.wasm'))).toBe(true)
    expect(assets.some((url) => url.endsWith('jbig2.wasm'))).toBe(true)
    const workerUrl = new URL((await worker).url(), page.url()).href
    expect(new URL(workerUrl).origin).toBe(app)
  })
  test(`serves a PDF byte range through ${app}`, async ({ page, pdf }) => {
    if (app === admin) {
      await page.context().addCookies(pdf.cookies)
    }

    await page.goto(app === admin ? `${admin}/exams` : `${student}/exams/${pdf.id}`)
    await page
      .getByRole('button', { name: /^Preview/ })
      .first()
      .click()
    const file = await page.locator('[data-pdf-src]').getAttribute('data-pdf-src')
    const partial = await page.request.get(app + String(file), { headers: { Range: 'bytes=0-7' } })
    expect(partial.status()).toBe(206)
    expect(partial.headers()['content-range']).toMatch(/^bytes 0-7\/\d+$/)
    expect(partial.headers()['x-content-type-options']).toBe('nosniff')
    expect(await partial.text()).toBe('%PDF-1.7')
    const expectedCache =
      app === admin ? 'private, no-cache' : 'public, max-age=3600, stale-while-revalidate=86400'
    expect(partial.headers()['cache-control']).toBe(expectedCache)
  })
}

test('renders text PDFs identically in Arabic RTL and English LTR', async ({ page, pdf }) => {
  await page.route('**/files/exams/**', (route) =>
    route.fulfill({ body: textPdf(), contentType: 'application/pdf' })
  )

  await page.goto(`${student}/exams/${pdf.id}`)
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const ltrCanvas = await readPage(page, 1)
  expect(await inkCoverage(ltrCanvas)).toBeGreaterThan(0.001)
  const ltrPixels = await ltrCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())

  await page.context().addCookies([{ name: 'phddz-lang', value: 'ar', url: student }])
  await page.goto(`${student}/exams/${pdf.id}`)
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await page.getByRole('button', { name: 'معاينة', exact: true }).click()
  const rtlCanvas = await readPage(page, 1)
  await expect(rtlCanvas).toHaveCSS('direction', 'ltr')
  const rtlPixels = await rtlCanvas.evaluate((el) => (el as HTMLCanvasElement).toDataURL())
  expect(rtlPixels === ltrPixels, 'RTL PDF canvas pixels should match LTR rendering').toBe(true)
})
