import { expect, type Locator, type Page } from '@playwright/test'

import { ADMIN_URL, SAMPLE_PDF_BUFFER } from '../../fixtures/constants'
import { publishControlPaper, seedInbox } from '../../fixtures/inbox'
import { test } from '../../fixtures/test'
import { expectAccessible, expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectFullPagePdf } from '../../helpers/pdf-preview'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../../helpers/ux-ui-audit'

test('restricts raw files and serves private downloads to the curator', async ({
  adminPage: page,
  playwright
}) => {
  const anonContext = await playwright.request.newContext({ baseURL: ADMIN_URL })
  const { createdSubmission, rawFileId } = await seedInbox(anonContext)
  // Unauthenticated requests to Admin Inbox endpoints must return 401 (CON-2)
  expect((await anonContext.get('/api/admin/submissions')).status()).toBe(401)
  expect(
    (
      await anonContext.get(`/api/admin/submissions/${createdSubmission.id}/files/${rawFileId}`)
    ).status()
  ).toBe(401)
  await anonContext.dispose()

  // Verify authenticated raw file & ZIP downloads succeed with safe attachment headers
  const downloadRes = await page.request.get(
    `/api/admin/submissions/${createdSubmission.id}/files/${rawFileId}`
  )
  expect(downloadRes.status()).toBe(200)
  expect(downloadRes.headers()['content-disposition']).toBe(
    `attachment; filename="USTHB_2025_AI_Coeff1.pdf"; filename*=UTF-8''USTHB_2025_AI_Coeff1.pdf`
  )
  expect(downloadRes.headers()['cache-control']).toBe('private, no-store')
  expect(downloadRes.headers()['content-security-policy']).toBe('sandbox')
  expect(downloadRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(downloadRes.headers()['accept-ranges']).toBe('bytes')
  expect(await downloadRes.body()).toEqual(SAMPLE_PDF_BUFFER)

  const zipRes = await page.request.get(
    `/api/admin/submissions/${createdSubmission.id}/files/archive`
  )
  expect(zipRes.status()).toBe(200)
  expect(zipRes.headers()['content-type']).toBe('application/zip')
  expect(zipRes.headers()['cache-control']).toBe('private, no-store')
  expect(zipRes.headers()['content-security-policy']).toBe('sandbox')
  expect(zipRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect((await zipRes.body()).subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]))
})

async function openInbox(page: Page) {
  // Open Admin Inbox from sidebar and verify live New badge + newest-first triage list
  const inboxNavLink = page.getByRole('link', { name: /Inbox/i })
  await inboxNavLink.click()
  await expect(page).toHaveURL(/\/submissions/)
  await expect(page.getByRole('heading', { name: 'Submissions Inbox' })).toBeVisible()
  await expect(page.getByText('3 submissions')).toBeVisible()
  await expect(inboxNavLink).toContainText('3')

  // Search by contributor/filename and clear
  await page.getByLabel('Search submissions').fill('USTHB_2025_AI_Coeff1.pdf')
  await expect(page.getByText('@amina_esi')).toBeVisible()
  await expect(page.getByText('@karim_usthb')).toBeHidden()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page.getByText('@karim_usthb')).toBeVisible()

  // Audit populated /submissions in Light & Dark themes + UX/UI compliance
  await expectAccessibleInBothThemes(page, '/submissions (populated)')
  await expectUxUiCompliance(page, 'admin /submissions (populated)', { requireActiveNav: true })
  await expectVisibleKeyboardFocus(page, 'admin /submissions (populated)')
}

async function previewAttachment(page: Page) {
  // Open Review Drawer for @amina_esi
  await page.getByRole('button', { name: 'Review submission from @amina_esi' }).click()
  const drawer = page.getByRole('dialog', { name: '@amina_esi' })
  await expect(drawer).toBeVisible()
  await expect(drawer).toHaveAttribute('data-side', 'right')
  await expect(
    drawer.getByRole('link', {
      name: 'drive.google.com/drive/folders/usthb-2025-ai',
      exact: true
    })
  ).toBeVisible()
  await expect(drawer.getByText('Attached Raw Files (2)')).toBeVisible()
  await expect(drawer.getByRole('link', { name: 'Download all' })).toBeVisible()
  await expect(drawer.getByText('USTHB_2025_AI_Coeff1.pdf')).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Preview USTHB_2025_AI_Page2.png' })).toHaveCount(
    0
  )

  // Open custom PDF preview modal for attached submission PDF above open Review Drawer
  const previewFile = drawer.getByRole('button', {
    name: 'Preview USTHB_2025_AI_Coeff1.pdf'
  })
  await previewFile.click()
  const submissionPreview = await expectFullPagePdf(page)
  await expect(submissionPreview).toHaveAccessibleName('Preview')
  await page.keyboard.press('Escape')
  await expect(submissionPreview).toBeHidden()
  await expect(drawer).toBeVisible()
  await expect(previewFile).toBeFocused()
  await expect(page.locator('[data-slot="tooltip-content"][data-instant="focus"]')).toHaveCSS(
    'animation-name',
    'none'
  )

  // Audit open Review Drawer in WCAG + UX/UI compliance
  await expectAccessible(page, '/submissions Review Drawer')
  await expectUxUiCompliance(page, 'admin /submissions Review Drawer')

  return drawer
}

async function saveReview(page: Page, drawer: Locator) {
  // Update status to Done and save private internal curator note
  await drawer.getByRole('button', { name: 'Done', exact: true }).click()
  await expect(drawer.getByRole('button', { name: 'Done', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await drawer
    .getByLabel('Internal curator note')
    .fill('Coeff 1 verified; ready for PDF formatting.')
  await drawer.getByRole('button', { name: 'Save note' }).click()
  await expect(drawer.getByRole('button', { name: 'Save note' })).toBeDisabled()

  // Reload and verify status & internal curator note persist
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Submissions Inbox' })).toBeVisible()
  await page.getByRole('tab', { name: /Done \(1\)/ }).click()
  await page.getByRole('button', { name: 'Review submission from @amina_esi' }).click()
  const reloadedDrawer = page.getByRole('dialog', { name: '@amina_esi' })
  await expect(reloadedDrawer.getByRole('button', { name: 'Done', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await expect(reloadedDrawer.getByLabel('Internal curator note')).toHaveValue(
    'Coeff 1 verified; ready for PDF formatting.'
  )

  return reloadedDrawer
}

async function deleteContributions(page: Page) {
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.getByRole('heading', { name: 'صندوق المساهمات' })).toBeVisible()
  await expect(page.getByText('3 مساهمات')).toBeVisible()
  await expectAccessibleInBothThemes(page, '/submissions (Arabic RTL)')
  await expectUxUiCompliance(page, 'admin /submissions (Arabic RTL)', {
    requireActiveNav: true
  })

  await page.getByRole('button', { name: 'مراجعة مساهمة @amina_esi' }).click()
  const arabicDrawer = page.getByRole('dialog', { name: '@amina_esi' })
  await expect(arabicDrawer).toHaveAttribute('data-side', 'left')
  await page.keyboard.press('Escape')
  await expect(arabicDrawer).toBeHidden()

  // Switch back to English and delete all 3 test submissions + temporary published exam
  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
  await expect(page.getByRole('heading', { name: 'Submissions Inbox' })).toBeVisible()

  for (const label of ['@karim_usthb', '@amina_esi', 'Anonymous']) {
    await page.getByRole('button', { name: `Review submission from ${label}` }).click()
    const activeDrawer = page.getByRole('dialog', { name: label })
    await activeDrawer.getByRole('button', { name: 'Delete submission' }).click()
    const confirmDelete = page.getByRole('alertdialog')
    await confirmDelete.getByRole('button', { name: 'Delete' }).click()
    await expect(activeDrawer).toBeHidden()
  }

  await expect(page.getByText('No submissions yet')).toBeVisible()
}

test('purging reviewed submissions leaves published papers intact', async ({
  adminPage: page,
  playwright
}) => {
  const publishedExam = await publishControlPaper(page)
  const anonymous = await playwright.request.newContext({ baseURL: ADMIN_URL })
  const { createdSubmission, rawFileId } = await seedInbox(anonymous)
  await anonymous.dispose()
  await page.goto('/exams')
  await openInbox(page)
  const drawer = await previewAttachment(page)
  const reloadedDrawer = await saveReview(page, drawer)
  // Purge raw files via AlertDialog confirmation and verify CON-1 (published exam untouched)
  await reloadedDrawer.getByRole('button', { name: 'Purge raw files' }).click()
  const purgeDialog = page.getByRole('alertdialog')
  await expect(purgeDialog.getByText('Purge raw inbox files?')).toBeVisible()
  await purgeDialog.getByRole('button', { name: 'Purge files' }).click()
  await expect(
    reloadedDrawer.getByText('Raw files were permanently purged from inbox storage.')
  ).toBeVisible()
  await expect(reloadedDrawer.getByRole('button', { name: 'Purge raw files' })).toBeDisabled()

  expect(
    (
      await page.request.get(`/api/admin/submissions/${createdSubmission.id}/files/${rawFileId}`)
    ).status()
  ).toBe(404)
  const publishedPdfAfterPurge = await page.request.get(`/api/admin/exams/${publishedExam.id}/file`)
  expect(publishedPdfAfterPurge.status()).toBe(200)
  expect(publishedPdfAfterPurge.headers()['cache-control']).toBe('private, no-cache')
  expect(publishedPdfAfterPurge.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(publishedPdfAfterPurge.headers()['accept-ranges']).toBe('bytes')
  expect(publishedPdfAfterPurge.headers().etag).toMatch(/^"[a-f0-9]{32}"$/)
  expect(await publishedPdfAfterPurge.body()).toEqual(SAMPLE_PDF_BUFFER)

  // Close drawer and verify Arabic RTL layout + drawer flipping left + WCAG
  await page.keyboard.press('Escape')
  await expect(reloadedDrawer).toBeHidden()
  await page.getByRole('tab', { name: /All \(3\)/ }).click()

  await deleteContributions(page)
  // Clean up temporary published exam PDF (still intact after deleting all submissions!)
  expect((await page.request.get(`/api/admin/exams/${publishedExam.id}/file`)).status()).toBe(200)

  await page.request.delete(`/api/admin/exams/${publishedExam.id}`)
})
