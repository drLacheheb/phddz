import { expect, type Page } from '@playwright/test'

import { ensureCategory } from '../../fixtures/archive'
import { SAMPLE_PDF_BUFFER } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessible, expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectFullPagePdf } from '../../helpers/pdf-preview'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../../helpers/ux-ui-audit'

async function publishPaper(page: Page) {
  await page.getByRole('button', { name: 'Publish Exam' }).first().click()
  const sheet = page.getByRole('dialog', { name: 'Publish Exam Paper' })
  await expect(sheet).toBeVisible()

  // Upload real PDF via file chooser
  const fileChooserPromise = page.waitForEvent('filechooser')
  await sheet.getByRole('button', { name: /Drop PDF here/i }).click()
  const chooser = await fileChooserPromise
  await chooser.setFiles({
    name: 'usthb_2025_ai.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE_PDF_BUFFER
  })
  await expect(sheet.getByText('usthb_2025_ai.pdf')).toBeVisible()

  // Select existing university
  const uniInput = sheet.getByLabel('University')
  await uniInput.click()
  await uniInput.fill('USTHB')
  await page.getByRole('option', { name: 'USTHB Algiers' }).click()

  // Set valid year
  await sheet.getByLabel('Year').fill('2025')

  // Select existing specialty
  const specInput = sheet.getByLabel('Specialty')
  await specInput.click()
  await specInput.fill('Artificial')
  await page.getByRole('option', { name: 'Artificial Intelligence' }).click()

  // Inline-create a brand new material via Enter key
  const materialsInput = sheet.getByLabel('Materials')
  await materialsInput.click()
  await materialsInput.fill('Machine Learning')
  await materialsInput.press('Enter')
  await expect(sheet.getByText('Machine Learning', { exact: true })).toBeVisible()

  // Audit the open Publish Exam sheet before submitting
  await expectAccessible(page, '/exams Publish Exam sheet')
  await expectUxUiCompliance(page, 'admin /exams Publish Exam sheet')

  await sheet.getByRole('button', { name: 'Publish Exam', exact: true }).click()
  await expect(sheet).toBeHidden()
}

async function verifyArabicExamList(page: Page) {
  // Switch to Arabic (RTL) via sidebar language button, verify RTL layout flips and WCAG in both themes
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('heading', { name: 'امتحانات الدكتوراه' })).toBeVisible()
  await expect(page.getByText('ورقة واحدة')).toBeVisible()
  await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute('data-side', 'right')
  await expectAccessibleInBothThemes(page, '/exams (Arabic RTL)')
  await expectUxUiCompliance(page, 'admin /exams (Arabic RTL)', { requireActiveNav: true })

  // Verify slide-over sheet flips to the left side in RTL (opposite the right sidebar)
  await page.getByRole('button', { name: 'نشر امتحان' }).click()
  const arabicSheet = page.getByRole('dialog', { name: 'نشر ورقة امتحان' })
  await expect(arabicSheet).toHaveAttribute('data-side', 'left')
  await page.keyboard.press('Escape')
  await expect(arabicSheet).toBeHidden()

  // Switch back to English (LTR)
  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')
  await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute('data-side', 'left')
}

test('publishes a paper with an inline material and removes it after preview', async ({
  adminPage: page
}) => {
  await ensureCategory(page.request, 'universities', 'USTHB Algiers')
  await ensureCategory(page.request, 'specialties', 'Artificial Intelligence')
  await page.goto('/exams')
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
  await publishPaper(page)
  // Verify published row and derived badges
  const row = page.getByRole('row', { name: /Artificial Intelligence.*USTHB Algiers.*2025/i })
  await expect(row).toBeVisible()
  await expect(row.getByText('C3')).toBeVisible()
  await expect(row.getByText('Machine Learning')).toBeVisible()

  // Open full-page custom PDF preview modal from Admin Exams row
  await row.getByRole('button', { name: /Preview Artificial Intelligence C3/i }).click()
  const examPreview = await expectFullPagePdf(page)
  await examPreview.getByRole('button', { name: 'Close preview' }).click()
  await expect(examPreview).toBeHidden()

  // Verify search filter
  await page.getByLabel('Filter exams').fill('Machine Learning')
  await expect(row).toBeVisible()
  await page.getByRole('button', { name: 'Reset' }).click()

  // Audit populated /exams table in both Light and Dark mode (English LTR)
  await expectAccessibleInBothThemes(page, '/exams (populated)')
  await expectUxUiCompliance(page, 'admin /exams (populated)', { requireActiveNav: true })
  await expectVisibleKeyboardFocus(page, 'admin /exams (populated)')

  await verifyArabicExamList(page)
  // Delete exam paper via AlertDialog confirmation
  await page.getByRole('button', { name: /Delete Artificial Intelligence C3/i }).click()
  const alertDialog = page.getByRole('alertdialog')
  await expect(alertDialog.getByText('Delete exam paper?')).toBeVisible()
  await alertDialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('No published PhD exams yet')).toBeVisible()
})
