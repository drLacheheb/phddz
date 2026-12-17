import { expect, type Locator, type Page } from '@playwright/test'

export async function expectFullPagePdf(page: Page): Promise<Locator> {
  const preview = page
    .getByRole('dialog')
    .filter({ has: page.locator('[data-pdf-viewer="custom"]') })
  await expect(preview).toBeVisible()
  await expect(page.locator('[data-slot="dialog-overlay"][data-open]')).toHaveCSS(
    'backdrop-filter',
    /blur\(/
  )
  // The canvas exists behind a skeleton until PDF.js finishes painting.
  await expect(preview.locator('[data-pdf-page="1"] canvas')).toHaveCSS('opacity', '1', {
    timeout: 15_000
  })
  await expect(preview.locator('[data-pdf-page="2"] canvas')).toHaveCSS('opacity', '1')
  const stage = preview.getByRole('region')
  expect(await stage.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await preview.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() })
  await expect(preview.getByRole('button')).toHaveCount(1)
  await expect(preview.getByRole('link')).toHaveCount(0)
  return preview
}
