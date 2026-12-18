import { expect, type Locator, type Page } from '@playwright/test'

import { admin, student } from './seed'
import { test } from './test'

async function measurePlaceholder(page: Page) {
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/admin/exams/*/file', async (route) => {
    await pending
    await route.continue()
  })
  await page
    .getByRole('button', { name: /^Preview/ })
    .first()
    .click()

  try {
    const dialog = page.getByRole('dialog')

    await expect(dialog).toHaveCSS('opacity', '1')
    await expect(page.locator('html')).toHaveCSS('overflow-y', 'hidden')
    const placeholder = await dialog
      .getByRole('status')
      .locator('[data-slot="skeleton"]')
      .boundingBox()

    return placeholder
  } finally {
    release()
  }
}

async function sampleExit(canvas: Locator) {
  // Sample in the page itself: a stable screenshot after dismissal misses
  // an early canvas removal or a backdrop returning to full opacity.
  return await canvas.evaluate(async (el) => {
    const popup = el.closest('[role="dialog"]')
    const overlay = document.querySelector('[data-slot="dialog-overlay"]')
    const close = popup?.querySelector('button')
    if (!popup || !overlay || !close) {
      throw new Error('Missing preview controls')
    }
    const samples = []
    close.click()
    await new Promise(requestAnimationFrame)
    while (popup.isConnected) {
      samples.push({
        popup: Number(getComputedStyle(popup).opacity),
        backdrop: Number(getComputedStyle(overlay).opacity),
        painted: el.isConnected && (el as HTMLCanvasElement).width > 0
      })
      await new Promise(requestAnimationFrame)
    }
    return samples
  })
}

test('Admin opens the first page without moving the archive or placeholder', async ({
  adminPage: page
}) => {
  await page.goto(`${admin}/exams`)
  await page.addStyleTag({ content: 'body { min-height: 180vh }' })
  const open = page.getByRole('button', { name: /^Preview/ }).first()
  await open.scrollIntoViewIfNeeded()
  await page.evaluate(() => {
    window.scrollTo(0, 40)
  })
  const trigger = page.getByRole('button', { name: /^Preview/, includeHidden: true }).first()
  const background = () =>
    trigger.evaluate((el) => [
      el.getBoundingClientRect().x,
      window.scrollY,
      document.body.clientWidth
    ])
  const before = await background()

  const placeholder = await measurePlaceholder(page)
  const dialog = page.getByRole('dialog')
  const backdrop = page.locator('[data-slot="dialog-overlay"]')

  const canvas = dialog.locator('[data-pdf-page="1"] canvas')
  await expect(canvas).toHaveCSS('opacity', '1')
  const first = await canvas.boundingBox()
  expect(placeholder).toMatchObject({ x: first?.x, y: first?.y, width: first?.width })
  expect(await background()).toEqual(before)
  for (const layer of [dialog, backdrop]) {
    expect(await layer.boundingBox()).toEqual({ x: 0, y: 0, ...page.viewportSize() })
    await expect(layer).toHaveCSS('transition-property', 'opacity')
    await expect(layer).toHaveCSS('animation-name', 'none')
  }

  await page.keyboard.press('Escape')
  await expect(backdrop).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden')
  expect(await background()).toEqual(before)
})

test('Admin keeps painted pages and backdrop synchronized until dismissal', async ({
  adminPage: page
}) => {
  await page.goto(`${admin}/exams`)

  const open = page.getByRole('button', { name: /^Preview/ }).first()

  await open.click()
  const dialog = page.getByRole('dialog')
  const backdrop = page.locator('[data-slot="dialog-overlay"]')

  const canvas = dialog.locator('[data-pdf-page="1"] canvas')
  await expect(canvas).toHaveCSS('opacity', '1')

  await expect(dialog).toHaveCSS('opacity', '1')
  await expect(backdrop).toHaveCSS('opacity', '1')
  const frames = await sampleExit(canvas)
  expect(frames.length).toBeGreaterThan(0)
  let previous = 1
  for (const frame of frames) {
    expect(frame.painted).toBe(true)
    expect(frame.backdrop).toBeLessThanOrEqual(previous)
    expect(frame.popup).toBeCloseTo(frame.backdrop, 2)
    previous = frame.backdrop
  }
  await expect(backdrop).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveCSS('overflow-y', 'hidden')
})

test('reduced motion skips all preview fades and Back releases the document', async ({
  page,
  pdf
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(`${student}/exams/${pdf.id}`)
  const open = page.getByRole('button', { name: 'Preview', exact: true })
  for (let i = 0; i < 2; i++) {
    await open.click()
    const canvas = page.locator('[data-pdf-page="1"] canvas')
    await expect(canvas).toHaveCSS('opacity', '1')
    for (const layer of [
      page.getByRole('dialog'),
      page.locator('[data-slot="dialog-overlay"]'),
      canvas
    ]) {
      await expect(layer).toHaveCSS('transition-property', 'none')
      await expect(layer).toHaveCSS('animation-name', 'none')
    }
    await page.goBack()
    await expect(page.locator('[data-pdf-viewer]')).toHaveCount(0)
    await expect
      .poll(() => page.workers().filter((w) => w.url().includes('pdf.worker')).length)
      .toBe(0)
  }
})
