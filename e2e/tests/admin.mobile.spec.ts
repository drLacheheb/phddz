import { type Cookie, expect, type Page, test } from '@playwright/test'

import { expectAccessibleInBothThemes } from '../helpers/a11y'
import { expectStrictMobileLayout } from '../helpers/mobile-layout'
import { expectFullPagePdf } from '../helpers/pdf-preview'
import { createSamplePdfBuffer } from '../helpers/sample-pdf'
import { expectUxUiCompliance } from '../helpers/ux-ui-audit'

const ADMIN_NAME = 'PhDDZ Curator'
const ADMIN_EMAIL = 'curator@phddz.org'
const ADMIN_PASSWORD = 'strongpassword123'

const MOBILE_VIEWPORTS = [
  { name: 'narrow-360', width: 360, height: 800 },
  { name: 'standard-390', width: 390, height: 844 }
] as const

async function ensureAdminAndSignIn(page: Page): Promise<Cookie[]> {
  await page.goto('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  if (page.url().includes('/setup')) {
    await page.getByLabel('Name').fill(ADMIN_NAME)
    await page.getByLabel('Email').fill(ADMIN_EMAIL)
    await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD)
    await page.getByLabel('Confirm Password').fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Create Admin Account' }).click()
  } else {
    await page.getByLabel('Email').fill(ADMIN_EMAIL)
    await page.getByLabel('Password').fill(ADMIN_PASSWORD)
    await page.getByRole('button', { name: 'Sign In' }).click()
  }
  await expect(page).toHaveURL(/\/exams/)
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
  return page.context().cookies()
}

async function switchAdminMobileLanguage(page: Page, language: 'en' | 'ar'): Promise<void> {
  const sidebarToggle = page.getByRole('button', { name: /Toggle Sidebar/i })
  const sidebar = page.getByRole('dialog', { name: 'Sidebar', exact: true })
  const needsSidebar = await sidebarToggle.isVisible().catch(() => false)
  if (needsSidebar) {
    await sidebarToggle.tap()
    await expect(sidebar).toBeVisible()
  }

  await page.getByRole('button', { name: /Change language|تغيير اللغة/ }).tap()
  const optionName = language === 'ar' ? /Arabic|العربية/ : /English|الإنجليزية/
  await page.getByRole('menuitem', { name: optionName }).tap()
  await expect(page.locator('html')).toHaveAttribute('lang', language)
  await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')

  if (needsSidebar) {
    await page.keyboard.press('Escape')
    await expect(sidebar).toBeHidden()
  }
}

async function auditAdminRouteOnMobile(
  page: Page,
  path: string,
  routeLabel: string
): Promise<void> {
  for (const vp of MOBILE_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto(path, { waitUntil: 'networkidle' })
    await expectStrictMobileLayout(page, `${routeLabel} [${vp.name}, EN LTR]`)
    await expectUxUiCompliance(page, `${routeLabel} [${vp.name}, EN LTR]`)
  }
  await expectAccessibleInBothThemes(page, `${routeLabel} [mobile, EN LTR]`)

  await switchAdminMobileLanguage(page, 'ar')
  for (const vp of MOBILE_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await expectStrictMobileLayout(page, `${routeLabel} [${vp.name}, AR RTL]`)
    await expectUxUiCompliance(page, `${routeLabel} [${vp.name}, AR RTL]`)
  }
  await expectAccessibleInBothThemes(page, `${routeLabel} [mobile, AR RTL]`)

  await switchAdminMobileLanguage(page, 'en')
}

test.describe.serial('PhDDZ Admin Studio Strict Mobile UI & UX Book Audit', () => {
  let adminCookies: Cookie[] = []

  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    const page = await context.newPage()
    adminCookies = await ensureAdminAndSignIn(page)
    await context.close()
  })

  test('passes strict mobile layout, UX/UI book audit, and language switching on /login', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    const page = await context.newPage()

    await auditAdminRouteOnMobile(page, '/login', 'admin /login')
    await context.close()
  })

  test('passes strict mobile layout on /exams, mobile sidebar navigation, and Publish Exam sheet', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    await context.addCookies(adminCookies)
    const page = await context.newPage()

    await auditAdminRouteOnMobile(page, '/exams', 'admin /exams')

    // Audit compact Filters bottom drawer on narrow 360px /exams screen
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole('button', { name: 'Filters' }).tap()
    const examFiltersDrawer = page.getByRole('dialog', { name: 'Filters' })
    await expect(examFiltersDrawer).toBeVisible()
    await expect(examFiltersDrawer).toHaveAttribute('data-side', 'bottom')
    await expectStrictMobileLayout(page, 'admin /exams [narrow-360, Filters drawer]')
    await expectUxUiCompliance(page, 'admin /exams [narrow-360, Filters drawer]')
    await examFiltersDrawer.getByRole('combobox', { name: 'Filter by university' }).tap()
    await expectStrictMobileLayout(page, 'admin /exams [narrow-360, university combobox]')
    await page.keyboard.press('Escape')
    await examFiltersDrawer.getByRole('combobox', { name: 'Filter by coefficient' }).tap()
    await page.getByRole('option', { name: 'Coeff 3' }).tap()
    await expect(page).toHaveURL(/coeff=/)
    await examFiltersDrawer.getByRole('button', { name: /^Show / }).tap()
    await expect(examFiltersDrawer).toBeHidden()
    await page.getByRole('button', { name: 'Filters (1 active)' }).tap()
    await examFiltersDrawer.getByRole('button', { name: 'Reset' }).tap()
    await expect(page).toHaveURL(/\/exams$/)
    await page.keyboard.press('Escape')
    await expect(examFiltersDrawer).toBeHidden()

    // Audit Publish Exam bottom drawer on narrow 360px screen + Escape dismissal
    await page.getByRole('button', { name: 'Publish Exam' }).first().tap()
    const sheet = page.getByRole('dialog', { name: 'Publish Exam Paper' })
    await expect(sheet).toBeVisible()
    await expect(sheet).toHaveAttribute('data-side', 'bottom')
    await expectStrictMobileLayout(page, 'admin /exams [narrow-360, Publish Exam drawer]')
    await expectUxUiCompliance(page, 'admin /exams [narrow-360, Publish Exam drawer]')
    await page.keyboard.press('Escape')
    await expect(sheet).toBeHidden()

    // Audit mobile sidebar drawer + verify auto-close on navigation
    await page.getByRole('button', { name: /Toggle Sidebar/i }).tap()
    const sidebarDialog = page.getByRole('dialog')
    await expect(sidebarDialog).toBeVisible()
    await expectStrictMobileLayout(page, 'admin /exams [narrow-360, mobile sidebar open]')
    await sidebarDialog.getByRole('link', { name: 'Categories' }).tap()
    await expect(page).toHaveURL(/\/categories/)
    await expect(sidebarDialog).toBeHidden()

    await context.close()
  })

  test('passes strict mobile layout and Edit Category drawer on /categories', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    await context.addCookies(adminCookies)
    const page = await context.newPage()

    await auditAdminRouteOnMobile(page, '/categories', 'admin /categories')

    // Audit narrow 360px tab switch + Edit Material drawer in EN and AR RTL
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole('tab', { name: /Materials/i }).tap()
    await expectStrictMobileLayout(page, 'admin /categories [narrow-360, Materials tab]')

    const firstEditButton = page.getByRole('button', { name: /^Edit / }).first()
    if (await firstEditButton.isVisible().catch(() => false)) {
      await firstEditButton.tap()
      const editDrawer = page.getByRole('dialog', { name: 'Edit Material' })
      await expect(editDrawer).toBeVisible()
      await expect(editDrawer).toHaveAttribute('data-side', 'bottom')
      await expectStrictMobileLayout(page, 'admin /categories [narrow-360, Edit Material drawer]')
      await expectUxUiCompliance(page, 'admin /categories [narrow-360, Edit Material drawer]')
      await page.keyboard.press('Escape')
      await expect(editDrawer).toBeHidden()
    }

    await context.close()
  })

  test('passes strict mobile layout on /courses, New Course Pack sheet, and Manage Sheets drawer', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    await context.addCookies(adminCookies)
    const page = await context.newPage()

    await auditAdminRouteOnMobile(page, '/courses', 'admin /courses')

    // Audit compact Filters bottom drawer on narrow 360px /courses screen
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole('button', { name: 'Filters' }).tap()
    const courseFiltersDrawer = page.getByRole('dialog', { name: 'Filters' })
    await expect(courseFiltersDrawer).toBeVisible()
    await expect(courseFiltersDrawer).toHaveAttribute('data-side', 'bottom')
    await expectStrictMobileLayout(page, 'admin /courses [narrow-360, Filters drawer]')
    await expectUxUiCompliance(page, 'admin /courses [narrow-360, Filters drawer]')
    await courseFiltersDrawer.getByRole('combobox', { name: 'Filter by semester' }).tap()
    await page.getByRole('option', { name: /^S3 / }).tap()
    await expect(page).toHaveURL(/semester=S3/)
    await courseFiltersDrawer.getByRole('button', { name: /^Show / }).tap()
    await expect(courseFiltersDrawer).toBeHidden()
    await page.getByRole('button', { name: 'Filters (1 active)' }).tap()
    await courseFiltersDrawer.getByRole('button', { name: 'Reset' }).tap()
    await expect(page).toHaveURL(/\/courses$/)
    await page.keyboard.press('Escape')
    await expect(courseFiltersDrawer).toBeHidden()

    // Audit New Course Pack bottom drawer on 360px
    await page.getByRole('button', { name: 'New Course Pack' }).first().tap()
    const packSheet = page.getByRole('dialog', { name: 'New Course Pack' })
    await expect(packSheet).toBeVisible()
    await expect(packSheet).toHaveAttribute('data-side', 'bottom')
    await expectStrictMobileLayout(page, 'admin /courses [narrow-360, New Course Pack drawer]')
    await expectUxUiCompliance(page, 'admin /courses [narrow-360, New Course Pack drawer]')
    await page.keyboard.press('Escape')
    await expect(packSheet).toBeHidden()

    // Audit Manage Sheets bottom drawer with seeded course pack sheets on 360px
    const manageButton = page.getByRole('button', { name: 'Manage Sheets' }).first()
    if (await manageButton.isVisible().catch(() => false)) {
      await manageButton.tap()
      const sheetsDrawer = page.getByRole('dialog', { name: /Manage Sheets:/i })
      await expect(sheetsDrawer).toBeVisible()
      await expect(sheetsDrawer).toHaveAttribute('data-side', 'bottom')
      await expectStrictMobileLayout(page, 'admin /courses [narrow-360, Manage Sheets drawer]')
      await expectUxUiCompliance(page, 'admin /courses [narrow-360, Manage Sheets drawer]')
      await page.keyboard.press('Escape')
      await expect(sheetsDrawer).toBeHidden()
    }

    await context.close()
  })

  test('passes strict mobile layout on /submissions and open Review Drawer', async ({
    browser
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    await context.addCookies(adminCookies)
    const page = await context.newPage()

    // Ensure at least one rich submission with Drive link + file exists for mobile drawer audit
    const seedRes = await page.request.post('/api/submissions', {
      multipart: {
        mode: 'both',
        contributorName: '@mobile_audit',
        note: 'Mobile drawer audit note + https://drive.google.com/drive/folders/mobile-audit-2025',
        files: {
          name: 'Mobile_Audit_Exam.pdf',
          mimeType: 'application/pdf',
          buffer: createSamplePdfBuffer()
        }
      }
    })
    expect(seedRes.status()).toBe(201)
    const seeded = (await seedRes.json()) as { id: string }

    await auditAdminRouteOnMobile(page, '/submissions', 'admin /submissions')

    // Audit open Review bottom drawer on narrow 360px viewport in EN LTR and AR RTL
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole('button', { name: 'Review submission from @mobile_audit' }).tap()
    const drawer = page.getByRole('dialog', { name: '@mobile_audit' })
    await expect(drawer).toBeVisible()
    await expect(drawer).toHaveAttribute('data-side', 'bottom')
    await expectStrictMobileLayout(page, 'admin /submissions [narrow-360, Review Drawer EN]')
    await expectUxUiCompliance(page, 'admin /submissions [narrow-360, Review Drawer EN]')

    // Open full-page custom PDF preview modal from mobile Review Drawer and verify clean return
    await drawer.getByRole('button', { name: 'Preview Mobile_Audit_Exam.pdf' }).tap()
    const mobilePdfPreview = await expectFullPagePdf(page)
    await expectStrictMobileLayout(page, 'admin /submissions [narrow-360, PDF preview]')
    await mobilePdfPreview.getByRole('button', { name: 'Close preview' }).tap()
    await expect(mobilePdfPreview).toBeHidden()
    await expect(drawer).toBeVisible()
    await expectStrictMobileLayout(page, 'admin /submissions [narrow-360, Review Drawer restored]')

    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()

    await switchAdminMobileLanguage(page, 'ar')
    await page.setViewportSize({ width: 360, height: 800 })
    await page.getByRole('button', { name: 'مراجعة مساهمة @mobile_audit' }).tap()
    const arDrawer = page.getByRole('dialog', { name: '@mobile_audit' })
    await expect(arDrawer).toBeVisible()
    await expect(arDrawer).toHaveAttribute('data-side', 'bottom')
    await expectStrictMobileLayout(page, 'admin /submissions [narrow-360, Review Drawer AR]')
    await expectUxUiCompliance(page, 'admin /submissions [narrow-360, Review Drawer AR]')
    await page.keyboard.press('Escape')
    await expect(arDrawer).toBeHidden()
    await switchAdminMobileLanguage(page, 'en')

    // Clean up seeded mobile test submission
    expect((await page.request.delete(`/api/admin/submissions/${seeded.id}`)).status()).toBe(200)
    await context.close()
  })
})
