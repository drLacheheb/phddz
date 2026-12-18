import { expect } from '@playwright/test'

import { examPdf } from './fixtures'
import { readPage } from './pages'
import { student } from './seed'
import { test } from './test'

test('long document scrolling and resize', async ({ page, pdf }) => {
  test.setTimeout(90000)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.route('**/files/exams/**', (route) =>
    route.fulfill({ body: examPdf(100), contentType: 'application/pdf' })
  )
  await page.goto(`${student}/exams/${pdf.id}`)
  const start = Date.now()
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const first = await (await readPage(page, 1)).elementHandle()
  console.info('First paint (ms)', Date.now() - start)
  for (const n of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 75, 100, 50]) {
    await readPage(page, n)
  }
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
