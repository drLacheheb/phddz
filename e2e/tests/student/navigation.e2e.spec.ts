import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { tanstack } from '../../fixtures/runtime'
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
  await page.route(
    (url) => url.href === exams || url.pathname.startsWith('/_serverFn/'),
    async (route) => {
      if (route.request().resourceType() === 'fetch') {
        requests++
        await gate
      }
      await route.continue()
    }
  )
  await page.goto(STUDENT_URL)
  const link = page.getByRole('link', { name: 'Browse PhD Exams' })
  const main = page.getByRole('main')
  try {
    await link.click()
    await expect(main).toHaveAttribute('aria-busy', 'true')
    expect(await main.evaluate((el) => getComputedStyle(el, '::before').height)).toBe('3px')
    // TanStack commits the URL at navigation start; Astro commits it at completion.
    const pendingUrl = tanstack ? exams : `${STUDENT_URL}/`
    await expect(page).toHaveURL(pendingUrl)
    await link.click()
    await expect(page).toHaveURL(pendingUrl)
    await expect(main).toHaveAttribute('aria-busy', 'true')
  } finally {
    release?.()
  }
  await expect(page).toHaveURL(exams)
  await expect(main).not.toHaveAttribute('aria-busy')
  expect(requests).toBe(1)
})

test('prefetches selected pages on hover and leaves PDF downloads alone', async ({
  page,
  archive: _archive
}) => {
  const urls: string[] = []
  page.on('request', (request) => urls.push(new URL(request.url()).pathname))
  await page.clock.install()
  await page.goto(`${STUDENT_URL}/exams`)
  await page.locator('a[download]').first().hover()
  await page.clock.runFor(200)
  expect(urls.filter((path) => path.startsWith('/files/') || path.endsWith('/file'))).toEqual([])
  await expect(page.locator('link[rel="prefetch"][href*="/files/"]')).toHaveCount(0)
  urls.length = 0
  await page.locator('header a[href="/courses"]').hover()
  await page.clock.runFor(200)
  await expect
    .poll(() => urls.filter((path) => path === '/courses' || path.startsWith('/_serverFn/')).length)
    .toBe(1)
})
