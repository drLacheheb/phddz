import { expect, type Page, test } from '@playwright/test'

import { expectAccessible, expectAccessibleInBothThemes } from '../helpers/a11y'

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
  test('redirects fresh database to /setup, passes WCAG in both themes, creates admin, and locks setup', async ({
    page
  }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/\/setup/)
    await expect(page.getByText('PhDDZ Setup')).toBeVisible()

    await expectAccessibleInBothThemes(page, '/setup')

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
  })

  test('manages categories, toggles light/dark theme, and passes WCAG contrast checks', async ({
    page
  }) => {
    await signInAsAdmin(page)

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
  })

  test('publishes an exam PDF with inline material creation, filters, audits WCAG, and deletes it', async ({
    page
  }) => {
    await signInAsAdmin(page)

    await page.getByRole('button', { name: 'Publish Exam' }).click()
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

    // Switch to Arabic (RTL) via sidebar language button, verify RTL layout flips and WCAG in both themes
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { name: 'امتحانات الدكتوراه' })).toBeVisible()
    await expect(page.getByText('ورقة واحدة')).toBeVisible()
    await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute('data-side', 'right')
    await expectAccessibleInBothThemes(page, '/exams (Arabic RTL)')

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

  test('signs out to /login, verifies locked /setup redirect, and passes WCAG in both themes', async ({
    page
  }) => {
    await signInAsAdmin(page)

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL(/\/login/)

    await expectAccessibleInBothThemes(page, '/login')

    // Visiting /setup while signed out after setup completes must redirect to /login
    await page.goto('/setup')
    await expect(page).toHaveURL(/\/login/)
  })
})
