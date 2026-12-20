import { expect, type Page } from '@playwright/test'

import { admin, student } from './seed'

export async function readPage(page: Page, number: number) {
  const slot = page.locator(`[data-pdf-page="${String(number)}"]`)
  await slot.evaluate((el) => {
    el.scrollIntoView({ block: 'center' })
  })
  const canvas = slot.locator('canvas')
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 15000 })
  return canvas
}

export async function openScan(page: Page, app: string, id: string) {
  const assets: string[] = []
  page.on('request', (req) => {
    // The React modal shell is separate from the PDF.js runtime and document.
    if (
      /\/pdfjs\/|\/pdf[.-](?!preview-modal-)(worker|[\w-]+\.js)|\/files\/|\/api\/.*\/file$/.test(
        new URL(req.url()).pathname
      )
    ) {
      assets.push(req.url())
    }
  })
  await page.goto(app === admin ? `${admin}/exams` : `${student}/exams/${id}`)
  const trigger = page.getByRole('button', { name: /^Preview/ }).first()
  await expect(trigger).toBeVisible()
  expect(assets).toEqual([])
  const worker = page.waitForEvent('worker', (w) => w.url().includes('pdf.worker'))
  await trigger.click()

  return { assets, worker }
}
