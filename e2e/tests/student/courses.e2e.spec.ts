import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectSsrHtmlContains } from '../../helpers/seo'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

test('preserves the theme during soft navigation and excludes empty packs', async ({
  page,
  archive: _archive
}) => {
  await page.goto(`${STUDENT_URL}/exams`)
  await page.evaluate(() => {
    Object.assign(window, { __softNavMarker: true })
  })
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)

  const primaryNav = page.getByRole('navigation', { name: 'Primary navigation' })
  await expect(primaryNav.getByRole('link', { name: 'PhD Exams', exact: true })).toHaveAttribute(
    'aria-current',
    'page'
  )
  await primaryNav.getByRole('link', { name: 'Courses', exact: true }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/courses`)
  await expect(page.getByRole('heading', { name: 'Course Packs' })).toBeVisible()
  await expect(primaryNav.getByRole('link', { name: 'Courses', exact: true })).toHaveAttribute(
    'aria-current',
    'page'
  )
  const marker = await page.evaluate(
    () => (window as Window & { __softNavMarker?: boolean }).__softNavMarker
  )
  expect(marker).toBe(true)
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.getByText('3 packs')).toBeVisible()

  // CON-6: empty course pack and its unused material never appear publicly
  await expect(page.getByText('Hidden Empty Material')).toHaveCount(0)

  // Audit populated /courses in Light and Dark modes (English LTR)
  await expectAccessibleInBothThemes(page, 'student /courses (English LTR)')
  await expectUxUiCompliance(page, 'student /courses (English LTR)', {
    requireSkipLink: true,
    requireActiveNav: true
  })
})

test('filters by semester and resource and reloads in Arabic', async ({
  page,
  archive: _archive
}) => {
  await page.goto(`${STUDENT_URL}/courses`)
  // Filter by Semester = S5 and Has TP => only USTHB Compilation pack matches
  await page.getByRole('combobox', { name: 'Filter by semester' }).click()
  await page.getByRole('option', { name: /^S5\b/ }).click()
  const resourceGroup = page.getByRole('group', { name: 'Filter by resource type' })
  await resourceGroup.getByRole('button', { name: 'Has TP', exact: true }).click()
  await expect(page.getByText('1 of 3 packs')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compilation' })).toBeVisible()
  await expect(page.getByText('1 Cours')).toBeVisible()
  await expect(page.getByText('2 TDs')).toBeVisible()
  await expect(page.getByText('1 TP')).toBeVisible()
  await expect(page).toHaveURL(/semester=S5/)
  await expect(page).toHaveURL(/has=tp/)

  // Reset restores all three packs
  await page.getByRole('button', { name: 'Reset' }).click()
  await expect(page.getByText('3 packs')).toBeVisible()

  // Switch to Arabic (RTL), confirm SSR reload without English flash, and audit WCAG
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.getByRole('heading', { name: 'حزم الدروس' })).toBeVisible()
  await expect(page.getByText('3 حزم')).toBeVisible()

  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/courses`, [
    'lang="ar"',
    'dir="rtl"',
    'حزم الدروس'
  ])
  await expectAccessibleInBothThemes(page, 'student /courses (Arabic RTL)')
  await expectUxUiCompliance(page, 'student /courses (Arabic RTL)', {
    requireSkipLink: true,
    requireActiveNav: true
  })
})

test('opens a deep-linked sheet and downloads the named PDF', async ({ page, archive: seeded }) => {
  const compilationPath = `/courses/usthb-compilation-s5-2024-2025-${seeded.compilationPack.id}`

  expect(seeded.compilationPack.id).toMatch(/^[a-z0-9]{10}$/)

  // Raw course ID preserves ?sheet= query parameter across 301 redirect
  const courseRedirect = await page.request.get(
    `${STUDENT_URL}/courses/${seeded.compilationPack.id}?sheet=sheet-1`,
    { maxRedirects: 0 }
  )
  expect(courseRedirect.status()).toBe(301)
  expect(courseRedirect.headers().location).toBe(`${compilationPath}?sheet=sheet-1`)

  await page.goto(`${STUDENT_URL}${compilationPath}`)
  await expect(page.getByRole('heading', { name: 'Compilation', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Cours (1)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'TDs (2)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'TPs (1)' })).toBeVisible()

  // Audit populated /courses/[slug] in Light and Dark modes
  await expectAccessibleInBothThemes(page, 'student /courses/[slug] (Compilation pack)')
  await expectUxUiCompliance(page, 'student /courses/[slug] (Compilation pack)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Open fullscreen PDF modal for TD 02, read cleanly, then close back to list
  await page.getByRole('button', { name: 'Preview TD 02: LL(1) Parsing' }).click()
  await expect(page).toHaveURL(new RegExp(`${compilationPath}\\?sheet=`))
  const sheetModal = page.getByRole('dialog')
  await expect(sheetModal).toBeVisible()
  await expect(sheetModal.getByRole('heading', { name: 'TD 02: LL(1) Parsing' })).toBeVisible()
  const customViewer = sheetModal.locator(
    `[data-pdf-viewer="custom"][data-pdf-src*="/files/courses/${seeded.compilationPack.id}/"][data-pdf-src$="USTHB_S5_Compilation_TD-02-LL-1-Parsing.pdf"]`
  )
  await expect(customViewer).toBeVisible()
  await expect(customViewer.locator('canvas[aria-label="Page 1"]')).toBeVisible()

  await sheetModal.getByRole('button', { name: 'Close preview' }).click()
  await expect(sheetModal).toBeHidden()
  await expect(page).toHaveURL(`${STUDENT_URL}${compilationPath}`)

  const downloadHref = await page
    .getByRole('link', { name: 'Download TD 02: LL(1) Parsing' })
    .getAttribute('href')
  expect(downloadHref).toMatch(
    new RegExp(
      `^/files/courses/${seeded.compilationPack.id}/[a-z0-9]{10}/USTHB_S5_Compilation_TD-02-LL-1-Parsing\\.pdf\\?download=1$`
    )
  )
  const downloadRes = await page.request.get(`${STUDENT_URL}${downloadHref ?? ''}`)
  expect(downloadRes.status()).toBe(200)
  expect(downloadRes.headers()['content-type']).toBe('application/pdf')
  expect(downloadRes.headers()['content-disposition']).toBe(
    'attachment; filename="USTHB_S5_Compilation_TD-02-LL-1-Parsing.pdf"; filename*=UTF-8\'\'USTHB_S5_Compilation_TD-02-LL-1-Parsing.pdf'
  )
  expect(downloadRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(downloadRes.headers().link).toBe(`<${STUDENT_URL}${compilationPath}>; rel="canonical"`)
})

test('omits empty categories and returns 404 for unavailable packs', async ({
  page,
  archive: seeded
}) => {
  const osPath = `/courses/esi-algiers-operating-systems-s4-2024-2025-${seeded.osPack.id}`

  // CON-6: Pack with only TD sheets omits Cours and TPs sections completely
  await page.goto(`${STUDENT_URL}${osPath}`)
  await expect(page.getByRole('heading', { name: 'Operating Systems' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'TDs (1)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Cours / })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: /^TPs / })).toHaveCount(0)

  // CON-6: Empty course pack and nonexistent pack both return 404
  const emptyRes = await page.goto(`${STUDENT_URL}/courses/${seeded.emptyPack.id}`)
  expect(emptyRes?.status()).toBe(404)
  await expect(page.getByText('Course pack not found')).toBeVisible()

  const missingRes = await page.goto(`${STUDENT_URL}/courses/does-not-exist`)
  expect(missingRes?.status()).toBe(404)
  await expect(page.getByText('Course pack not found')).toBeVisible()
  await expectUxUiCompliance(page, 'student /courses/does-not-exist (404)', {
    requireSkipLink: true,
    requireActiveNav: true
  })
})
