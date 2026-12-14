import { type Cookie, expect, type Page, test } from '@playwright/test'

import { expectAccessible, expectAccessibleInBothThemes } from '../helpers/a11y'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../helpers/ux-ui-audit'

const ADMIN_NAME = 'PhDDZ Curator'
const ADMIN_EMAIL = 'curator@phddz.org'
const ADMIN_PASSWORD = 'strongpassword123'
const SAMPLE_PDF_BUFFER = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

async function signInAsAdmin(page: Page): Promise<void> {
  await page.goto('/login')
  await page.getByLabel('Email').fill(ADMIN_EMAIL)
  await page.getByLabel('Password').fill(ADMIN_PASSWORD)
  await page.getByRole('button', { name: 'Sign In' }).click()
  await expect(page).toHaveURL(/\/exams/)
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
}

test.describe.serial('PhDDZ Admin E2E & WCAG Accessibility', () => {
  let adminCookies: Cookie[] = []

  async function restoreAdminSession(page: Page): Promise<void> {
    if (adminCookies.length > 0) {
      await page.context().addCookies(adminCookies)
      await page.goto('/exams')
      await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
      return
    }
    await signInAsAdmin(page)
    adminCookies = await page.context().cookies()
  }

  test('redirects fresh database to /setup, passes WCAG in both themes, creates admin, and locks setup', async ({
    page
  }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/setup/)
    await expect(page.getByText('PhDDZ Setup')).toBeVisible()

    await expectAccessibleInBothThemes(page, '/setup')
    await expectUxUiCompliance(page, 'admin /setup')
    await expectVisibleKeyboardFocus(page, 'admin /setup')

    await page.getByLabel('Name').fill(ADMIN_NAME)
    await page.getByLabel('Email').fill(ADMIN_EMAIL)
    await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD)
    await page.getByLabel('Confirm Password').fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Create Admin Account' }).click()

    await expect(page).toHaveURL(/\/exams/)
    await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()

    // Setup route must stay permanently locked after first admin exists
    await page.goto('/setup')
    await expect(page).toHaveURL(/\/exams/)

    adminCookies = await page.context().cookies()
  })

  test('manages categories, toggles light/dark theme, and passes WCAG contrast checks', async ({
    page
  }) => {
    await restoreAdminSession(page)

    await page.getByRole('link', { name: 'Categories' }).click()
    await expect(page).toHaveURL(/\/categories/)
    await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible()

    // Add university and rename inline
    await page.getByPlaceholder(/Add university/i).fill('USTHB')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('USTHB', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Rename' }).click()
    await page.getByLabel('Rename USTHB').fill('USTHB Algiers')
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('USTHB Algiers', { exact: true })).toBeVisible()

    // Add specialty
    await page.getByRole('tab', { name: /Specialties/i }).click()
    await page.getByPlaceholder(/Add PhD specialty/i).fill('Artificial Intelligence')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('Artificial Intelligence', { exact: true })).toBeVisible()

    // Toggle dark mode via real sidebar footer button and verify WCAG in both themes
    const darkToggle = page.getByRole('button', { name: 'Switch to dark mode' })
    await darkToggle.click()
    await expect(page.locator('html')).toHaveClass(/dark/)
    await expectAccessible(page, '/categories (dark mode via toggle)')

    await page.getByRole('button', { name: 'Switch to light mode' }).click()
    await expect(page.locator('html')).not.toHaveClass(/dark/)
    await expectAccessible(page, '/categories (light mode via toggle)')
    await expectUxUiCompliance(page, 'admin /categories', { requireActiveNav: true })
  })

  test('publishes an exam PDF with inline material creation, filters, audits WCAG, and deletes it', async ({
    page
  }) => {
    await restoreAdminSession(page)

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

    // Verify published row and derived badges
    const row = page.getByRole('row', { name: /Artificial Intelligence.*USTHB Algiers.*2025/i })
    await expect(row).toBeVisible()
    await expect(row.getByText('C3')).toBeVisible()
    await expect(row.getByText('Machine Learning')).toBeVisible()

    // Verify search filter
    await page.getByLabel('Filter exams').fill('Machine Learning')
    await expect(row).toBeVisible()
    await page.getByRole('button', { name: 'Reset' }).click()

    // Audit populated /exams table in both Light and Dark mode (English LTR)
    await expectAccessibleInBothThemes(page, '/exams (populated)')
    await expectUxUiCompliance(page, 'admin /exams (populated)', { requireActiveNav: true })
    await expectVisibleKeyboardFocus(page, 'admin /exams (populated)')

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

    // Delete exam paper via AlertDialog confirmation
    await page.getByRole('button', { name: /Delete Artificial Intelligence C3/i }).click()
    const alertDialog = page.getByRole('alertdialog')
    await expect(alertDialog.getByText('Delete exam paper?')).toBeVisible()
    await alertDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('No published PhD exams yet')).toBeVisible()
  })

  test('manages course packs and ordered sheets across Light/Dark and Arabic RTL with WCAG checks', async ({
    page
  }) => {
    await restoreAdminSession(page)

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

    await sheetsDrawer.getByRole('button', { name: 'Done' }).click()
    await expect(sheetsDrawer).toBeHidden()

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
    await arabicDrawer.getByRole('button', { name: 'تم' }).click()
    await expect(arabicDrawer).toBeHidden()

    // Switch back to English and delete the course pack cleanly
    await page.getByRole('button', { name: 'تغيير اللغة' }).click()
    await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
    await expect(page.getByRole('heading', { name: 'Course Packs' })).toBeVisible()

    await page.getByRole('button', { name: /Delete Compilation \(USTHB Algiers/i }).click()
    const deleteDialog = page.getByRole('alertdialog')
    await expect(deleteDialog.getByText('Delete course pack?')).toBeVisible()
    await deleteDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('No course packs yet')).toBeVisible()
  })

  test('signs out to /login, verifies locked /setup redirect, and passes WCAG in both themes', async ({
    page
  }) => {
    await signInAsAdmin(page)

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login/)

    await expectAccessibleInBothThemes(page, '/login')
    await expectUxUiCompliance(page, 'admin /login')
    await expectVisibleKeyboardFocus(page, 'admin /login')

    // Visiting /setup while signed out after setup completes must redirect to /login
    await page.goto('/setup')
    await expect(page).toHaveURL(/\/login/)
  })
})
