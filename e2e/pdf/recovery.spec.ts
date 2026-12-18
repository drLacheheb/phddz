import { expect } from '@playwright/test'

import { lockedPdf } from './fixtures'
import { failSecondPageOnce } from './instrumentation'
import { readPage } from './pages'
import { admin, student } from './seed'
import { test } from './test'

test('reports expired admin access and preserves the exam list', async ({ adminPage: page }) => {
  await page.route('**/api/admin/exams/*/file', (route) => route.fulfill({ status: 401 }))
  await page.goto(`${admin}/exams`)
  const open = page.getByRole('button', { name: /^Preview/ }).first()
  await open.click()
  await expect(page.getByRole('alert')).toContainText('sign in again')
  await page.keyboard.press('Escape')
  await expect(open).toBeVisible()
})

test('retries one failed page without reloading the document', async ({ page, pdf }) => {
  await page.goto(`${student}/exams/${pdf.id}`)
  await page.evaluate(failSecondPageOnce)
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const first = await (await readPage(page, 1)).elementHandle()
  const failed = page.locator('[data-pdf-page="2"]').getByRole('alert')
  await expect(failed).toContainText('Unable to display this page.')
  await failed.getByRole('button', { name: 'Try again' }).click()
  await readPage(page, 2)
  expect(await first.evaluate((el) => el.isConnected)).toBe(true)
})

test('recovers from interrupted, invalid and locked PDFs', async ({ page, pdf }) => {
  await page.goto(`${student}/exams/${pdf.id}`)
  let attempt = 0
  await page.route('**/files/exams/**', (route) => {
    attempt++
    if (attempt === 1) {
      return route.abort('connectionfailed')
    }
    if (attempt === 2) {
      return route.fulfill({ body: '%PDF-1.7\nbroken', contentType: 'application/pdf' })
    }
    if (attempt === 3) {
      return route.fulfill({ body: lockedPdf(), contentType: 'application/pdf' })
    }
    return route.continue()
  })
  const open = page.getByRole('button', { name: 'Preview', exact: true })
  await open.click()
  const retry = page.getByRole('button', { name: 'Try again' })
  await expect(page.getByRole('alert')).toContainText('Unable to render this PDF')
  await retry.click()
  await expect(page.getByRole('alert')).toContainText('Unable to render this PDF')
  await retry.click()
  await expect(page.getByText(/requires a password/)).toBeVisible()
  await page.keyboard.press('Escape')
  await open.click()
  await readPage(page, 1)
})

test('closing a pending preview releases its worker and permits reopening', async ({
  page,
  pdf
}) => {
  await page.goto(`${student}/exams/${pdf.id}`)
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
