import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'

test('shows progress during navigation and avoids restarting a pending request', async ({
  page
}) => {
  const exams = `${STUDENT_URL}/exams`
  let requests = 0
  let release: (() => void) | undefined
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(exams, async (route) => {
    if (route.request().resourceType() === 'fetch') {
      requests++
      await gate
    }
    await route.continue()
  })
  await page.goto(STUDENT_URL)
  const link = page.getByRole('link', { name: 'Browse PhD Exams' })
  const main = page.getByRole('main')
  try {
    await link.click()
    await expect(main).toHaveAttribute('aria-busy', 'true')
    expect(await main.evaluate((el) => getComputedStyle(el, '::before').height)).toBe('3px')
    await link.click()
    await expect(page).toHaveURL(`${STUDENT_URL}/`)
  } finally {
    release?.()
  }
  await expect(page).toHaveURL(exams)
  expect(requests).toBe(1)
  await expect(main).not.toHaveAttribute('aria-busy')
})

test('prefetches selected pages on hover and leaves PDF downloads alone', async ({
  page,
  archive: _archive
}) => {
  await page.clock.install()
  await page.goto(`${STUDENT_URL}/exams`)
  await page.locator('a[download]').first().hover()
  await page.clock.runFor(200)
  await expect(page.locator('link[rel="prefetch"][href*="/files/"]')).toHaveCount(0)
  await page.locator('header a[href="/courses"]').hover()
  await page.clock.runFor(200)
  await expect(page.locator('link[rel="prefetch"][href$="/courses"]')).toHaveCount(1)
})
