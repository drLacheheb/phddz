import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectFullPagePdf } from '../../helpers/pdf-preview'
import { expectSsrHtmlContains } from '../../helpers/seo'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../../helpers/ux-ui-audit'

test('filters the public exam archive by material and language', async ({
  page,
  archive: _archive
}) => {
  // Home renders Smart Landing Hub and navigates to /exams without login
  await page.goto(STUDENT_URL)
  await page.getByRole('link', { name: 'Browse PhD Exams' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/exams`)
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
  await expect(page.getByText('3 papers')).toBeVisible()

  // Audit populated /exams in Light and Dark modes (English LTR)
  await expectAccessibleInBothThemes(page, 'student /exams (English LTR)')
  await expectUxUiCompliance(page, 'student /exams (English LTR)', {
    requireSkipLink: true,
    requireActiveNav: true
  })
  await expectVisibleKeyboardFocus(page, 'student /exams (English LTR)')

  // Multi-material filtering via searchable Materials combobox (Machine Learning + Deep Learning => only AI Coeff 3)
  await page.getByRole('combobox', { name: 'Filter by material tags' }).click()
  await page.getByRole('option', { name: /Machine Learning/i }).click()
  await expect(page.getByText('2 of 3 papers')).toBeVisible()
  await page.getByRole('option', { name: /Deep Learning/i }).click()
  await expect(page.getByText('1 of 3 papers')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/materialId=/)
  await expect(page.getByRole('button', { name: 'Remove Machine Learning filter' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remove Deep Learning filter' })).toBeVisible()

  // Combine incompatible language filter to verify empty state and Reset button
  const langGroup = page.getByRole('group', { name: 'Filter by language' })
  await langGroup.getByRole('button', { name: 'EN', exact: true }).click()
  await expect(page.getByText('No matching exam papers')).toBeVisible()

  await page.getByRole('button', { name: 'Reset' }).first().click()
  await expect(page.getByText('3 papers')).toBeVisible()
})

test('returns from preview and renders the archive in Arabic on reload', async ({
  page,
  archive: _archive
}) => {
  await page.goto(STUDENT_URL)
  await page.getByRole('link', { name: 'Browse PhD Exams' }).click()

  // Open fullscreen custom PDF.js preview modal directly from /exams without leaving the filtered archive
  await page
    .getByRole('button', { name: /Preview Artificial Intelligence USTHB 2025/i })
    .first()
    .click()
  const examPreviewModal = await expectFullPagePdf(page)
  await expect(
    examPreviewModal.locator('[data-pdf-viewer="custom"][data-pdf-src*="/files/exams/"]')
  ).toBeVisible()
  await expect(examPreviewModal.locator('canvas[aria-label="Page 1"]')).toBeVisible()
  await expect(examPreviewModal.getByRole('toolbar')).toHaveCount(0)
  // Click the translucent margin beside the centered PDF page to close the lightbox
  await page.mouse.click(24, 240)
  await expect(examPreviewModal).toBeHidden()
  await expect(page).toHaveURL(`${STUDENT_URL}/exams`)

  // Switch to Arabic (RTL) via top header language menu and audit WCAG in both themes
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'امتحانات الدكتوراه' })).toBeVisible()
  await expect(page.getByText('3 أوراق')).toBeVisible()

  // Verify SSR renders Arabic directly on refresh (zero English flash)
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/exams`, [
    'lang="ar"',
    'dir="rtl"',
    'امتحانات الدكتوراه'
  ])
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'امتحانات الدكتوراه' })).toBeVisible()

  await expectAccessibleInBothThemes(page, 'student /exams (Arabic RTL)')
  await expectUxUiCompliance(page, 'student /exams (Arabic RTL)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Switch back to English (LTR)
  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
})

test('redirects legacy exam URLs and links companion papers', async ({ page, archive: seeded }) => {
  const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`
  const coeff1Path = `/exams/usthb-artificial-intelligence-2025-coeff-1-${seeded.aiCoeff1.id}`
  const dsSoloPath = `/exams/esi-algiers-data-science-2024-coeff-3-${seeded.dsSolo.id}`

  expect(seeded.aiCoeff3.id).toMatch(/^[a-z0-9]{10}$/)
  expect(seeded.aiCoeff1.id).toMatch(/^[a-z0-9]{10}$/)

  // Visiting raw ID or stale slug returns a permanent 301 redirect to canonical hybrid slug URL
  const rawIdRedirect = await page.request.get(`${STUDENT_URL}/exams/${seeded.aiCoeff3.id}`, {
    maxRedirects: 0
  })
  expect(rawIdRedirect.status()).toBe(301)
  expect(rawIdRedirect.headers().location).toBe(coeff3Path)

  const staleSlugRedirect = await page.request.get(
    `${STUDENT_URL}/exams/old-university-2020-coeff-1-${seeded.aiCoeff3.id}`,
    { maxRedirects: 0 }
  )
  expect(staleSlugRedirect.status()).toBe(301)
  expect(staleSlugRedirect.headers().location).toBe(coeff3Path)

  // Open Coeff 3 paper detail page and launch full-page preview modal
  await page.goto(`${STUDENT_URL}${coeff3Path}`)
  await expect(page.getByRole('heading', { name: 'Artificial Intelligence' })).toBeVisible()
  const examPdfPath = `/files/exams/${seeded.aiCoeff3.id}/${seeded.aiCoeff3.downloadFilename}`
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute(
    'download',
    seeded.aiCoeff3.downloadFilename
  )
  await expect(page.getByText(/Companion paper from the same concours/i)).toBeVisible()

  // Audit detail page in both Light and Dark modes
  await expectAccessibleInBothThemes(page, 'student /exams/[slug] (detail + companion)')
  await expectUxUiCompliance(page, 'student /exams/[slug] (detail + companion)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Open full-page custom PDF preview modal from /exams/[slug] and dismiss with Escape
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  const detailModal = page.getByRole('dialog')
  await expect(detailModal).toBeVisible()
  await expect(
    detailModal.locator(`[data-pdf-viewer="custom"][data-pdf-src="${examPdfPath}"]`)
  ).toBeVisible()
  await expect(detailModal.locator('canvas[aria-label="Page 1"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detailModal).toBeHidden()

  // Jump to Coeff 1 companion paper
  await page.getByRole('link', { name: 'Open Coeff 1' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}${coeff1Path}`)
  await expect(page.getByRole('link', { name: 'Open Coeff 3' })).toBeVisible()

  // Solo paper renders zero companion banner
  await page.goto(`${STUDENT_URL}${dsSoloPath}`)
  await expect(page.getByRole('heading', { name: 'Data Science' })).toBeVisible()
  await expect(page.getByText(/Companion paper from the same concours/i)).toHaveCount(0)
})

test('serves downloads, ranges, conditional requests and canonical filenames', async ({
  page,
  archive: seeded
}) => {
  const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`

  const examPdfPath = `/files/exams/${seeded.aiCoeff3.id}/${seeded.aiCoeff3.downloadFilename}`

  // Verify clean /files PDF URL delivery: attachment download, RFC 5987, ETag/304, Range/206, HEAD, canonical Link, and 301 filename redirect
  const downloadRes = await page.request.get(`${STUDENT_URL}${examPdfPath}?download=1`)
  expect(downloadRes.status()).toBe(200)
  expect(downloadRes.headers()['content-type']).toBe('application/pdf')
  expect(downloadRes.headers()['content-disposition']).toBe(
    'attachment; filename="USTHB_2025_Artificial-Intelligence_Coeff3_FR.pdf"; filename*=UTF-8\'\'USTHB_2025_Artificial-Intelligence_Coeff3_FR.pdf'
  )
  expect(downloadRes.headers()['accept-ranges']).toBe('bytes')
  expect(downloadRes.headers()['cache-control']).toContain('public, max-age=3600')
  expect(downloadRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(downloadRes.headers().link).toBe(`<${STUDENT_URL}${coeff3Path}>; rel="canonical"`)
  const etag = downloadRes.headers().etag
  expect(etag).toMatch(/^"[0-9a-f]{32}"$/)

  const notModifiedRes = await page.request.get(`${STUDENT_URL}${examPdfPath}`, {
    headers: { 'If-None-Match': etag ?? '' }
  })
  expect(notModifiedRes.status()).toBe(304)

  const partialRes = await page.request.get(`${STUDENT_URL}${examPdfPath}`, {
    headers: { Range: 'bytes=0-7' }
  })
  expect(partialRes.status()).toBe(206)
  expect(partialRes.headers()['content-range']).toMatch(/^bytes 0-7\//)
  expect(await partialRes.text()).toBe('%PDF-1.7')

  const headRes = await page.request.head(`${STUDENT_URL}${examPdfPath}`)
  expect(headRes.status()).toBe(200)
  expect(headRes.headers()['content-type']).toBe('application/pdf')

  const staleFilenameRedirect = await page.request.get(
    `${STUDENT_URL}/files/exams/${seeded.aiCoeff3.id}/stale-old-name.pdf?download=1`,
    { maxRedirects: 0 }
  )
  expect(staleFilenameRedirect.status()).toBe(301)
  expect(staleFilenameRedirect.headers().location).toBe(`${examPdfPath}?download=1`)
})

test('shows an accessible missing exam page', async ({ page, archive: _archive }) => {
  // Verify missing exam renders clean 404 page
  const missingRes = await page.goto(`${STUDENT_URL}/exams/does-not-exist`)
  expect(missingRes?.status()).toBe(404)
  await expect(page.getByText('Exam paper not found')).toBeVisible()
  await expectUxUiCompliance(page, 'student /exams/does-not-exist (404)', {
    requireSkipLink: true,
    requireActiveNav: true
  })
})
