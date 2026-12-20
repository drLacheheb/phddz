import { expect, type Page } from '@playwright/test'

import {
  SAMPLE_PDF_BUFFER,
  SAMPLE_PNG_BUFFER,
  SAMPLE_ZIP_BUFFER,
  STUDENT_URL
} from '../../fixtures/constants'
import { tanstack } from '../../fixtures/runtime'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectSsrHtmlContains } from '../../helpers/seo'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

async function sendFiles(page: Page) {
  // 1. Landing on /contribute shows only the 3 mode choices (form hidden until a mode is chosen)
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send contribution' })).toHaveCount(0)

  // Pick "Files only": chooser hides, form appears with Change button and dropzone only
  await page.getByRole('button', { name: /Files only/i }).click()
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toHaveCount(0)
  await expect(page.getByLabel('Notes, links, or request')).toHaveCount(0)
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText('Attach at least one file before sending.')

  // 2. Multi-file upload (PDF + PNG + ZIP) in "Files only" mode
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

  // 3. Reset returns to mode chooser; pick "Text or link" (zero files)
  await page.getByRole('button', { name: 'Send another contribution' }).click()
  await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
}

async function verifyArabicForm(page: Page) {
  // 7. Switch to Arabic RTL on /contribute, verify SSR + WCAG in Light & Dark modes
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
  // Navigate from landing page Community CTA to /contribute without login
  await page.goto(STUDENT_URL)
  await page.getByRole('link', { name: 'Send exams or files' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
  await expect(page.getByRole('heading', { name: 'Contribute to PhDDZ' })).toBeVisible()

  // Audit /contribute form in Light and Dark modes (English LTR)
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

  // 8. CON-2 Private Inbox isolation: no public GET /api/submissions and zero archive leakage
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
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute${tanstack ? '?mode=note' : '#note'}`)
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

  // Missing file in "Files & note" triggers clear validation error
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText('Attach at least one file before sending.')

  await fileInput.setInputFiles({
    name: 'malware.exe',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00])
  })
  await expect(page.getByRole('alert')).toContainText('malware.exe')
  await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')

  // 5. Server-side magic-byte rejection of spoofed PDF preserves the typed note (CON-7)
  await fileInput.setInputFiles({
    name: 'spoofed.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not really a pdf document')
  })
  await page.getByRole('button', { name: 'Send contribution' }).click()
  await expect(page.getByRole('alert')).toContainText('does not match a valid PDF document')
  await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')
  await page.getByRole('button', { name: 'Remove spoofed.pdf' }).click()

  // 6. Combined files + note + optional contributor handle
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
