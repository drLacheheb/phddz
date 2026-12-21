import { expect, type Page } from '@playwright/test'

import {
  SAMPLE_PDF_BUFFER,
  SAMPLE_PNG_BUFFER,
  SAMPLE_ZIP_BUFFER,
  STUDENT_URL
} from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectSsrHtmlContains } from '../../helpers/seo'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

test.describe('before hydration', () => {
  test.use({ javaScriptEnabled: false })

  test('keeps private contribution fields and submission disabled', async ({ page, context }) => {
    await page.goto(`${STUDENT_URL}/contribute?mode=both`)
    const notice = page.locator('main noscript')
    await expect(notice).toBeVisible()
    await expect(notice).toHaveText('Enable JavaScript to send a contribution.', {
      useInnerText: true
    })
    await expect(page.getByRole('form')).toHaveAttribute('method', 'post')
    await expect(page.getByLabel('Notes, links, or request')).toBeDisabled()
    await expect(page.getByLabel('Your name or handle (optional)')).toBeDisabled()
    await expect(page.locator('input[type="file"]')).toBeDisabled()
    await expect(page.getByRole('button', { name: 'Send contribution' })).toBeDisabled()

    await context.addCookies([{ name: 'phddz-lang', value: 'ar', url: STUDENT_URL }])
    await page.goto(`${STUDENT_URL}/contribute`)
    await expect(notice).toBeVisible()
    await expect(notice).toHaveText('فعّل JavaScript لإرسال مساهمتك.', { useInnerText: true })
    await expect(page.getByRole('button', { name: /ملفات فقط/ })).toBeDisabled()
    await expect(page.getByRole('button', { name: /نص أو رابط/ })).toBeDisabled()
    await expect(page.getByRole('button', { name: /ملفات وملاحظة/ })).toBeDisabled()
  })
})

test('translates active errors and marks only the affected fields', async ({ page }) => {
  await page.goto(`${STUDENT_URL}/contribute?mode=both`)
  const file = page.locator('input[type="file"]')
  const note = page.locator('textarea')
  const alert = page.getByRole('alert')
  await file.setInputFiles({ name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await expect(alert).toContainText('"bad.txt" is not a supported file type')
  await expect(note).not.toHaveAttribute('aria-invalid', 'true')
  await expect(file).toHaveAttribute('aria-invalid', 'true')
  await expect(file).toHaveAccessibleDescription(/"bad.txt" is not a supported file type/)
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(alert).toContainText('الملف "bad.txt" غير مدعوم')

  await page.getByRole('button', { name: 'إرسال المساهمة' }).click()
  await expect(note).toHaveAttribute('aria-invalid', 'true')
  await expect(file).toHaveAttribute('aria-invalid', 'true')
  await file.setInputFiles({
    name: 'exam.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE_PDF_BUFFER
  })
  await expect(file).not.toHaveAttribute('aria-invalid', 'true')
  await expect(note).toHaveAttribute('aria-invalid', 'true')
  await expect(alert).toContainText('اكتب ملاحظة أو رابطًا أو طلبًا قبل الإرسال.')
  await expect(note).toHaveAccessibleDescription('اكتب ملاحظة أو رابطًا أو طلبًا قبل الإرسال.')
  await note.fill('Draft')
  await expect(alert).toHaveCount(0)
})

test('shows the upload limit and the server retry delay without losing files', async ({ page }) => {
  await page.goto(`${STUDENT_URL}/contribute?mode=files`)
  const send = page.locator('button[type="submit"]')
  const alert = page.getByRole('alert')
  await page.locator('input[type="file"]').setInputFiles({
    name: 'exam.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE_PDF_BUFFER
  })
  await page.route('**/api/submissions', (route) =>
    route.fulfill({
      status: 413,
      json: { error: 'File "exam.pdf" exceeds the 25 MB per-file limit' }
    })
  )
  await send.click()
  await expect(alert).toContainText('"exam.pdf" exceeds the 25 MB per-file limit.')
  await page.route('**/api/submissions', (route) =>
    route.fulfill({ status: 413, json: { error: 'Submission exceeds the request size limit' } })
  )
  await send.click()
  await expect(alert).toContainText('Selected files exceed the 50 MB total upload limit.')
  await page.route('**/api/submissions', (route) =>
    route.fulfill({ status: 429, headers: { 'Retry-After': '37' } })
  )
  await send.click()
  await expect(alert).toContainText('Try again in 37 seconds.')
  await expect(page.locator('input[type="file"]')).not.toHaveAttribute('aria-invalid', 'true')
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(alert).toContainText(/37 ثانية/)
  await page.route('**/api/submissions', (route) =>
    route.fulfill({ status: 429, headers: { 'Retry-After': '897' } })
  )
  await send.click()
  await expect(alert).toContainText(/15 دقيقة/)
  await page.route('**/api/submissions', (route) => route.fulfill({ status: 429 }))
  await send.click()
  await expect(alert).toContainText('يرجى المحاولة لاحقًا.')
  await expect(page.getByText('exam.pdf', { exact: true })).toBeVisible()
})

test('switches to Arabic offline without losing a draft', async ({ page, context }) => {
  await page.goto(`${STUDENT_URL}/contribute?mode=note`)
  await page.getByLabel('Notes, links, or request').fill('Private draft')
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByLabel('ملاحظات أو روابط أو طلب')).toHaveValue('Private draft')
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute?mode=note`)
})

async function sendFiles(page: Page) {
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send contribution' })).toHaveCount(0)

  await page.getByRole('button', { name: /Files only/i }).click()
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toHaveCount(0)
  await expect(page.getByLabel('Notes, links, or request')).toHaveCount(0)
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText('Attach at least one file before sending.')

  const fileInput = page.locator('input[type="file"]')
  await fileInput.setInputFiles([
    { name: 'usthb_raw.pdf', mimeType: 'application/pdf', buffer: SAMPLE_PDF_BUFFER },
    { name: 'scan_page.png', mimeType: 'image/png', buffer: SAMPLE_PNG_BUFFER },
    { name: 'archive_pack.zip', mimeType: 'application/zip', buffer: SAMPLE_ZIP_BUFFER }
  ])
  await expect(page.getByText('3 files attached')).toBeVisible()
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
  await expect(page.getByText('3 files received')).toBeVisible()
  await expect(page.getByText('usthb_raw.pdf')).toBeVisible()
  await expect(page.getByText('scan_page.png')).toBeVisible()
  await expect(page.getByText('archive_pack.zip')).toBeVisible()

  await page.getByRole('button', { name: 'Send another contribution' }).click()
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
}

async function verifyArabicForm(page: Page) {
  await page.getByRole('button', { name: 'Send another contribution' }).click()
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'ساهم في أرشيف PhDDZ' })).toBeVisible()

  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/contribute`, [
    'lang="ar"',
    'dir="rtl"',
    'ساهم في أرشيف PhDDZ'
  ])
  await expectAccessibleInBothThemes(page, 'student /contribute (Arabic RTL)')
  await expectUxUiCompliance(page, 'student /contribute (Arabic RTL)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
}

test('accepts files and a private link without publishing either', async ({
  page,
  archive: _archive
}) => {
  await page.goto(STUDENT_URL)
  await page.getByRole('link', { name: 'Send exams or files' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
  await expect(page.getByRole('heading', { name: 'Contribute to PhDDZ' })).toBeVisible()

  await expectAccessibleInBothThemes(page, 'student /contribute (English LTR)')
  await expectUxUiCompliance(page, 'student /contribute (English LTR)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  await sendFiles(page)
  const fileInput = page.locator('input[type="file"]')

  await page.getByRole('button', { name: /Text or link/i }).click()
  await expect(fileInput).toHaveCount(0)
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText(
    'Enter a note, link, or request before sending.'
  )

  const privateSentinel = 'CON2_E2E_PRIVATE_DRIVE_LINK_9402'
  const noteInput = page.getByLabel('Notes, links, or request')
  await noteInput.fill(`https://drive.google.com/drive/folders/${privateSentinel}`)
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
  await expect(page.getByText('Anonymous')).toBeVisible()
  await expect(page.getByText(privateSentinel)).toBeVisible()

  const publicGetRes = await page.request.get(`${STUDENT_URL}/api/submissions`)
  expect([404, 405]).toContain(publicGetRes.status())

  await page.goto(`${STUDENT_URL}/?q=${encodeURIComponent(privateSentinel)}`)
  await expect(page.getByText('No matching exams or course packs')).toBeVisible()

  await page.goto(`${STUDENT_URL}/exams`)
  await expect(page.getByText('3 papers')).toBeVisible()
})

test('keeps the note across navigation and invalid uploads until submission', async ({
  page,
  archive: _archive
}) => {
  await page.goto(`${STUDENT_URL}/contribute`)
  await page.getByRole('button', { name: /Text or link/i }).click()
  await page.getByLabel('Notes, links, or request').fill('Previous contribution')
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await page.getByRole('button', { name: 'Send another contribution' }).click()
  const fileInput = page.locator('input[type="file"]')

  const noteInput = page.getByLabel('Notes, links, or request')

  await page.getByRole('button', { name: /Text or link/i }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute?mode=note`)
  await noteInput.fill('Keep this note safe while testing invalid files')
  await page.goBack()
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
  await page.getByRole('button', { name: /Text or link/i }).click()
  await page.getByRole('button', { name: 'All options' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
  await page.getByRole('button', { name: /Files & note/i }).click()
  await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')

  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText('Attach at least one file before sending.')

  await fileInput.setInputFiles({
    name: 'malware.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00])
  })
  await expect(page.getByRole('alert')).toContainText('malware.exe')
  await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')

  await fileInput.setInputFiles({
    name: 'spoofed.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not really a pdf document')
  })
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText('does not match a valid PDF document')
  await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')
  await page.getByRole('button', { name: 'Remove spoofed.pdf' }).click()

  await fileInput.setInputFiles({
    name: 'esi_2025.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE_PDF_BUFFER
  })
  await noteInput.fill('ESI 2025 AI exam with solutions')
  await page.getByLabel('Your name or handle (optional)').fill('@amina_esi')
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
  await expect(page.getByText('@amina_esi')).toBeVisible()
  await expect(page.getByText('1 file received')).toBeVisible()
  await expect(page.getByText('ESI 2025 AI exam with solutions')).toBeVisible()

  await verifyArabicForm(page)
})
