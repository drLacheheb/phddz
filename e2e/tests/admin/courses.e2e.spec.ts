import { expect, type Locator, type Page } from '@playwright/test'

import { ensureCategory } from '../../fixtures/archive'
import { SAMPLE_PDF_BUFFER } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessible, expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectFullPagePdf } from '../../helpers/pdf-preview'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

async function createPack(page: Page) {
  await page.getByRole('link', { name: 'Courses' }).click()
  await expect(page).toHaveURL(/\/courses/)
  await expect(page.getByRole('heading', { name: 'Course Packs' })).toBeVisible()

  // Create a new Course Pack with inline Material creation
  await page.getByRole('button', { name: 'New Course Pack' }).first().click()
  const packSheet = page.getByRole('dialog', { name: 'New Course Pack' })
  await expect(packSheet).toBeVisible()

  const uniInput = packSheet.getByLabel('University')
  await uniInput.click()
  await uniInput.fill('USTHB')
  await page.getByRole('option', { name: 'USTHB Algiers' }).click()

  const matInput = packSheet.getByLabel('Material')
  await matInput.click()
  await matInput.fill('Compilation')
  await matInput.press('Enter')
  await expect(matInput).toHaveValue('Compilation')

  await packSheet.getByLabel('Academic Year').fill('2024/2025')
  await expectAccessible(page, '/courses New Course Pack sheet')
  await expectUxUiCompliance(page, 'admin /courses New Course Pack sheet')

  await packSheet.getByRole('button', { name: 'Create & Manage Sheets' }).click()

  // Manage Sheets drawer opens automatically for the new pack
  const sheetsDrawer = page.getByRole('dialog', {
    name: /Manage Sheets: Compilation/i
  })
  await expect(sheetsDrawer).toBeVisible()

  return sheetsDrawer
}

async function orderTutorials(page: Page, sheetsDrawer: Locator) {
  // Upload two TD PDFs
  const tdUploadChooser = page.waitForEvent('filechooser')
  await sheetsDrawer.getByRole('button', { name: /Drop TD PDFs here/i }).click()
  const chooser = await tdUploadChooser
  await chooser.setFiles([
    {
      name: 'TD_01_Lexical.pdf',
      mimeType: 'application/pdf',
      buffer: SAMPLE_PDF_BUFFER
    },
    {
      name: 'TD_02_Parsing.pdf',
      mimeType: 'application/pdf',
      buffer: SAMPLE_PDF_BUFFER
    }
  ])

  await expect(sheetsDrawer.getByText('TD 01 Lexical')).toBeVisible()
  await expect(sheetsDrawer.getByText('TD 02 Parsing')).toBeVisible()
  await expect(sheetsDrawer.getByRole('tab', { name: 'TD (2)' })).toBeVisible()

  // Inline rename first TD sheet
  await sheetsDrawer.getByRole('button', { name: 'Rename TD 01 Lexical' }).click()
  const renameInput = sheetsDrawer.getByLabel('New title for TD 01 Lexical')
  await renameInput.fill('TD 01: Lexical Analysis')
  await renameInput.press('Enter')
  await expect(sheetsDrawer.getByText('TD 01: Lexical Analysis')).toBeVisible()

  // Reorder sheets via keyboard-accessible Move down button
  await sheetsDrawer.getByRole('button', { name: 'Move TD 01: Lexical Analysis down' }).click()
  await expect(sheetsDrawer.getByRole('button', { name: 'Move TD 02 Parsing up' })).toBeDisabled()

  // Audit populated Manage Sheets drawer in WCAG
  await expectAccessible(page, '/courses Manage Sheets drawer')
  await expectUxUiCompliance(page, 'admin /courses Manage Sheets drawer')
}

async function previewLecture(page: Page, sheetsDrawer: Locator) {
  // Switch to Cours tab and upload 1 Cours PDF
  await sheetsDrawer.getByRole('tab', { name: 'Cours (0)' }).click()
  const coursChooserPromise = page.waitForEvent('filechooser')
  await sheetsDrawer.getByRole('button', { name: /Drop Cours PDFs here/i }).click()
  const coursChooser = await coursChooserPromise
  await coursChooser.setFiles({
    name: 'Cours_Complet.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE_PDF_BUFFER
  })
  await expect(sheetsDrawer.getByText('Cours Complet')).toBeVisible()
  await expect(sheetsDrawer.getByRole('tab', { name: 'Cours (1)' })).toBeVisible()

  // Open custom PDF preview modal stacked above Manage Sheets drawer; Escape closes only PDF modal
  const previewSheet = sheetsDrawer.getByRole('button', { name: 'Preview Cours Complet' })
  await previewSheet.click()
  const sheetPreview = await expectFullPagePdf(page)
  await page.keyboard.press('Escape')
  await expect(sheetPreview).toBeHidden()
  await expect(sheetsDrawer).toBeVisible()
  await expect(previewSheet).toBeFocused()

  await sheetsDrawer.getByRole('button', { name: 'Done' }).click()
  await expect(sheetsDrawer).toBeHidden()
}

async function switchDuringDismissal(page: Page) {
  // Switch to Arabic (RTL), confirm Manage Sheets drawer flips left, and audit WCAG
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.getByRole('heading', { name: 'حزم الدروس' })).toBeVisible()
  await expect(page.getByText('حزمة واحدة')).toBeVisible()
  await expectAccessibleInBothThemes(page, '/courses (Arabic RTL)')
  await expectUxUiCompliance(page, 'admin /courses (Arabic RTL)', { requireActiveNav: true })

  await page.getByRole('button', { name: 'إدارة الملفات' }).click()
  const arabicDrawer = page.getByRole('dialog', { name: /إدارة الملفات: Compilation/i })
  await expect(arabicDrawer).toHaveAttribute('data-side', 'left')
  const nextPreview = await arabicDrawer
    .getByRole('button', { name: 'معاينة TD 01: Lexical Analysis' })
    .elementHandle()
  await arabicDrawer.getByRole('button', { name: 'معاينة TD 02 Parsing' }).click()
  const arabicPreview = await expectFullPagePdf(page)
  await expect(arabicPreview.locator('canvas').first()).toHaveAccessibleName('الصفحة 1')
  // Request another sheet during the exit, before the previous close can complete.
  await arabicPreview.evaluate((popup, next) => {
    function switchSheet(event: Event) {
      if (event.target !== popup || !popup.hasAttribute('data-closed')) {
        return
      }
      popup.removeEventListener('transitionstart', switchSheet)
      if (next instanceof HTMLButtonElement) {
        next.click()
      }
    }
    popup.addEventListener('transitionstart', switchSheet)
    popup.querySelector('button')?.click()
  }, nextPreview)
  await expect(arabicPreview.getByRole('heading')).toHaveText('TD 01: Lexical Analysis')
  await expectFullPagePdf(page)
  await arabicPreview.getByRole('button', { name: 'إغلاق المعاينة' }).click()
  await expect(arabicPreview).toBeHidden()
  await arabicDrawer.getByRole('button', { name: 'تم' }).click()
  await expect(arabicDrawer).toBeHidden()

  // Switch back to English and delete the course pack cleanly
  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
  await expect(page.getByRole('heading', { name: 'Course Packs' })).toBeVisible()
}

test('orders uploaded sheets and returns from preview to the course pack', async ({
  adminPage: page
}) => {
  await ensureCategory(page.request, 'universities', 'USTHB Algiers')
  await page.goto('/exams')
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
  const sheetsDrawer = await createPack(page)
  await orderTutorials(page, sheetsDrawer)
  await previewLecture(page, sheetsDrawer)
  // Verify table row displays counts and metadata cleanly
  const packRow = page.getByRole('row', { name: /Compilation.*S5.*USTHB Algiers.*2024\/2025/i })
  await expect(packRow).toBeVisible()
  await expect(packRow.getByText('LMD')).toBeVisible()
  await expect(packRow.getByText('1 Cours · 2 TDs')).toBeVisible()

  // Verify search filter & reset
  await page.getByLabel('Filter course packs').fill('Compilation')
  await expect(packRow).toBeVisible()
  await page.getByRole('button', { name: 'Reset' }).click()

  // WCAG audit in Light and Dark themes
  await expectAccessibleInBothThemes(page, '/courses (populated)')
  await expectUxUiCompliance(page, 'admin /courses (populated)', { requireActiveNav: true })

  await switchDuringDismissal(page)

  await page.getByRole('button', { name: /Delete Compilation \(USTHB Algiers/i }).click()
  const deleteDialog = page.getByRole('alertdialog')
  await expect(deleteDialog.getByText('Delete course pack?')).toBeVisible()
  await deleteDialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('No course packs yet')).toBeVisible()
})
