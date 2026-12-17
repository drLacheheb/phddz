import { type Cookie, expect, type Page, test } from '@playwright/test'

import { expectAccessible, expectAccessibleInBothThemes } from '../helpers/a11y'
import { expectFullPagePdf } from '../helpers/pdf-preview'
import { createSamplePdfBuffer } from '../helpers/sample-pdf'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../helpers/ux-ui-audit'

const ADMIN_NAME = 'PhDDZ Curator'
const ADMIN_EMAIL = 'curator@phddz.org'
const ADMIN_PASSWORD = 'strongpassword123'
const SAMPLE_PDF_BUFFER = createSamplePdfBuffer()
const SAMPLE_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])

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

    // Add university, rename and attach search aliases via Edit drawer
    await page.getByPlaceholder(/Add university/i).fill('USTHB')
    await page.getByRole('button', { name: 'Add' }).click()
    await expect(page.getByText('USTHB', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Edit USTHB' }).click()
    const editDrawer = page.getByRole('dialog', { name: 'Edit University' })
    await expect(editDrawer).toBeVisible()
    await expect(editDrawer).toHaveAttribute('data-side', 'right')

    await editDrawer.getByLabel('Name').fill('USTHB Algiers')
    const aliasInput = editDrawer.getByLabel('Search aliases')
    await aliasInput.fill('Bab Ezzouar, bab ezzouar, Houari Boumediene')
    await aliasInput.press('Enter')

    await expect(editDrawer.getByText('2 aliases')).toBeVisible()
    await expect(
      editDrawer.getByText('USTHB Algiers · Bab Ezzouar · Houari Boumediene')
    ).toBeVisible()
    await expectAccessible(page, '/categories Edit University drawer')
    await expectUxUiCompliance(page, 'admin /categories Edit University drawer')

    await editDrawer.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDrawer).toBeHidden()
    await expect(page.getByText('USTHB Algiers', { exact: true })).toBeVisible()
    await expect(page.getByText('Bab Ezzouar', { exact: true })).toBeVisible()
    await expect(page.getByText('Houari Boumediene', { exact: true })).toBeVisible()

    // Reload and remove one alias to verify persistence
    await page.reload()
    await expect(page.getByText('Bab Ezzouar', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Edit USTHB Algiers' }).click()
    const reloadDrawer = page.getByRole('dialog', { name: 'Edit University' })
    await reloadDrawer.getByRole('button', { name: 'Remove alias Houari Boumediene' }).click()
    await expect(reloadDrawer.getByText('1 alias')).toBeVisible()
    await reloadDrawer.getByRole('button', { name: 'Save changes' }).click()
    await expect(reloadDrawer).toBeHidden()
    await expect(page.getByText('Houari Boumediene', { exact: true })).toHaveCount(0)
    await expect(page.getByText('Bab Ezzouar', { exact: true })).toBeVisible()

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
    const nextPreview = await arabicDrawer
      .getByRole('button', { name: 'معاينة TD 01: Lexical Analysis' })
      .elementHandle()
    await arabicDrawer.getByRole('button', { name: 'معاينة TD 02 Parsing' }).click()
    const arabicPreview = await expectFullPagePdf(page)
    await expect(arabicPreview.locator('canvas').first()).toHaveAccessibleName('الصفحة 1')
    // Request another sheet during the exit, before the previous close can complete.
    await arabicPreview.evaluate((popup, next) => {
      function switchSheet(event: Event) {
        if (event.target !== popup || !popup.hasAttribute('data-closed')) return
        popup.removeEventListener('transitionstart', switchSheet)
        if (next instanceof HTMLButtonElement) next.click()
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

    await page.getByRole('button', { name: /Delete Compilation \(USTHB Algiers/i }).click()
    const deleteDialog = page.getByRole('alertdialog')
    await expect(deleteDialog.getByText('Delete course pack?')).toBeVisible()
    await deleteDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('No course packs yet')).toBeVisible()
  })

  test('reviews, downloads, triages, purges, and deletes submissions in Admin Inbox across Light/Dark and Arabic RTL', async ({
    page,
    playwright
  }) => {
    await restoreAdminSession(page)

    // Seed a published catalog exam PDF so we can prove CON-1 (purge/delete never touches published storage)
    const catalogRes = await page.request.get('/api/admin/categories')
    const catalog = (await catalogRes.json()) as {
      universities: { id: string }[]
      specialties: { id: string }[]
      materials: { id: string }[]
    }
    const publishedExamRes = await page.request.post('/api/admin/exams', {
      multipart: {
        universityId: catalog.universities[0]?.id ?? '',
        specialtyId: catalog.specialties[0]?.id ?? '',
        year: '2025',
        coeff: '3',
        language: 'FR',
        materialIds: JSON.stringify([catalog.materials[0]?.id ?? '']),
        file: {
          name: 'Published_Catalog_Check.pdf',
          mimeType: 'application/pdf',
          buffer: SAMPLE_PDF_BUFFER
        }
      }
    })
    expect(publishedExamRes.status()).toBe(201)
    const publishedExam = (await publishedExamRes.json()) as { id: string }

    try {
      // Submit 3 anonymous contributions via the public endpoint (including a 2-file submission)
      const anonContext = await playwright.request.newContext({ baseURL: 'http://127.0.0.1:4173' })
      const noteSubRes = await anonContext.post('/api/submissions', {
        data: {
          mode: 'note',
          note: 'Drive archive link: https://drive.google.com/drive/folders/constantine-2024'
        }
      })
      expect(noteSubRes.status()).toBe(201)

      const multiFileForm = new FormData()
      multiFileForm.append('mode', 'both')
      multiFileForm.append('contributorName', '@amina_esi')
      multiFileForm.append(
        'note',
        'USTHB 2025 AI exam scans + https://drive.google.com/drive/folders/usthb-2025-ai'
      )
      multiFileForm.append(
        'files',
        new File([new Uint8Array(SAMPLE_PDF_BUFFER)], 'USTHB_2025_AI_Coeff1.pdf', {
          type: 'application/pdf'
        })
      )
      multiFileForm.append(
        'files',
        new File([SAMPLE_PNG_BUFFER], 'USTHB_2025_AI_Page2.png', { type: 'image/png' })
      )
      const filesSubRes = await fetch('http://127.0.0.1:4173/api/submissions', {
        method: 'POST',
        body: multiFileForm
      })
      expect(filesSubRes.status).toBe(201)
      const createdSubmission = (await filesSubRes.json()) as {
        id: string
        files: { id: string }[]
      }
      const rawFileId = createdSubmission.files[0]?.id ?? ''

      const thirdSubRes = await anonContext.post('/api/submissions', {
        multipart: {
          mode: 'both',
          contributorName: '@karim_usthb',
          note: 'Scan file ready for verification',
          files: {
            name: 'Scan_Page1.png',
            mimeType: 'image/png',
            buffer: SAMPLE_PNG_BUFFER
          }
        }
      })
      expect(thirdSubRes.status()).toBe(201)

      // Unauthenticated requests to Admin Inbox endpoints must return 401 (CON-2)
      expect((await anonContext.get('/api/admin/submissions')).status()).toBe(401)
      expect(
        (
          await anonContext.get(`/api/admin/submissions/${createdSubmission.id}/files/${rawFileId}`)
        ).status()
      ).toBe(401)
      await anonContext.dispose()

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
      await expect(
        drawer.getByRole('button', { name: 'Preview USTHB_2025_AI_Page2.png' })
      ).toHaveCount(0)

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

      // Audit open Review Drawer in WCAG + UX/UI compliance
      await expectAccessible(page, '/submissions Review Drawer')
      await expectUxUiCompliance(page, 'admin /submissions Review Drawer')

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
      await expect(
        reloadedDrawer.getByRole('button', { name: 'Done', exact: true })
      ).toHaveAttribute('aria-pressed', 'true')
      await expect(reloadedDrawer.getByLabel('Internal curator note')).toHaveValue(
        'Coeff 1 verified; ready for PDF formatting.'
      )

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
          await page.request.get(
            `/api/admin/submissions/${createdSubmission.id}/files/${rawFileId}`
          )
        ).status()
      ).toBe(404)
      const publishedPdfAfterPurge = await page.request.get(
        `/api/admin/exams/${publishedExam.id}/file`
      )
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

      // Clean up temporary published exam PDF (still intact after deleting all submissions!)
      expect((await page.request.get(`/api/admin/exams/${publishedExam.id}/file`)).status()).toBe(
        200
      )
    } finally {
      await page.request.delete(`/api/admin/exams/${publishedExam.id}`)
    }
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
