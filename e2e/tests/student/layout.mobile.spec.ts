import { expect, type Page } from '@playwright/test'

import { MOBILE_VIEWPORTS, SAMPLE_PDF_BUFFER, STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectStrictMobileLayout } from '../../helpers/mobile-layout'
import { expectFullPagePdf } from '../../helpers/pdf-preview'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

async function setLanguage(page: Page, language: 'en' | 'ar'): Promise<void> {
  await page.getByRole('button', { name: /Change language|تغيير اللغة/ }).click()
  const optionName = language === 'ar' ? /Arabic|العربية/ : /English|الإنجليزية/
  await page.getByRole('menuitem', { name: optionName }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', language)
  await expect(page.locator('html')).toHaveAttribute('dir', language === 'ar' ? 'rtl' : 'ltr')
}

async function auditRouteAcrossViewports(
  page: Page,
  url: string,
  routeLabel: string
): Promise<void> {
  for (const vp of MOBILE_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await page.goto(url, { waitUntil: 'networkidle' })
    await expectStrictMobileLayout(page, `${routeLabel} [${vp.name}, EN LTR]`)
    await expectUxUiCompliance(page, `${routeLabel} [${vp.name}, EN LTR]`, {
      requireSkipLink: true
    })
  }

  await expectAccessibleInBothThemes(page, `${routeLabel} [mobile, EN LTR]`)

  // Switch to Arabic RTL and audit narrow 360px + standard 390px
  await setLanguage(page, 'ar')
  for (const vp of MOBILE_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height })
    await expectStrictMobileLayout(page, `${routeLabel} [${vp.name}, AR RTL]`)
    await expectUxUiCompliance(page, `${routeLabel} [${vp.name}, AR RTL]`, {
      requireSkipLink: true
    })
  }
  await expectAccessibleInBothThemes(page, `${routeLabel} [mobile, AR RTL]`)

  // Restore English for subsequent steps
  await setLanguage(page, 'en')
}

test('searches and navigates on a phone', async ({ page, archive: _archive }) => {
  await auditRouteAcrossViewports(page, `${STUDENT_URL}/`, 'student /')

  // Interactive mobile search flow on narrow 360px screen
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: 'Compilation S5', exact: true }).tap()
  await expect(page).toHaveURL(/\/\?q=Compilation/)
  await expect(
    page
      .getByLabel('Instant search results')
      .getByRole('heading', { name: 'University Course Packs (1)' })
  ).toBeVisible()
  await expectStrictMobileLayout(page, 'student /?q=Compilation S5 [narrow-360, search results]')

  // Clear search and audit header dropdown menu + mobile navigation drawer open states
  await page.getByRole('button', { name: 'Clear search' }).tap()
  await expect(page).toHaveURL(`${STUDENT_URL}/`)
  await page.getByRole('button', { name: 'Change language' }).tap()
  await expectStrictMobileLayout(page, 'student / [narrow-360, language menu open]')
  await page.keyboard.press('Escape')

  // Mobile navigation drawer (EN LTR) + tap through to /exams
  await page.getByRole('button', { name: 'Open navigation menu' }).tap()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expectStrictMobileLayout(page, 'student / [narrow-360, mobile nav drawer open]')
  await page.getByRole('dialog').getByRole('link', { name: 'PhD Exams' }).tap()
  await expect(page).toHaveURL(`${STUDENT_URL}/exams`)
})

test('filters and previews exam papers on a phone', async ({ page, archive: seeded }) => {
  await auditRouteAcrossViewports(page, `${STUDENT_URL}/exams`, 'student /exams')

  // Open mobile Filters bottom drawer on 360px and audit comboboxes, toggles, and active chips
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: /^Filters/ }).tap()
  const examFiltersDrawer = page.getByRole('dialog', { name: 'Filters' })
  await expect(examFiltersDrawer).toBeVisible()
  await expect(examFiltersDrawer).toHaveAttribute('data-side', 'bottom')
  await expectStrictMobileLayout(page, 'student /exams [narrow-360, filters drawer open]')

  await examFiltersDrawer.getByRole('combobox', { name: 'Filter by university' }).tap()
  await expectStrictMobileLayout(page, 'student /exams [narrow-360, university combobox open]')
  await page.keyboard.press('Escape')

  await examFiltersDrawer.getByRole('combobox', { name: 'Filter by material tags' }).tap()
  await expectStrictMobileLayout(page, 'student /exams [narrow-360, materials combobox open]')
  await page.getByRole('option', { name: /Machine Learning/i }).tap()
  await page.keyboard.press('Escape')

  const coeffGroup = examFiltersDrawer.getByRole('group', { name: 'Filter by coefficient' })
  await coeffGroup.getByRole('button', { name: 'Coeff 3', exact: true }).tap()
  await examFiltersDrawer.getByRole('button', { name: /^Show / }).tap()
  await expect(examFiltersDrawer).toBeHidden()
  await expectStrictMobileLayout(page, 'student /exams?coeff=3 [narrow-360, filtered + chip]')
  await page.getByRole('button', { name: 'Remove Machine Learning filter' }).tap()
  await expectStrictMobileLayout(page, 'student /exams?coeff=3 [narrow-360, filtered]')

  // Open fullscreen PDF modal from mobile exam card and audit strict touch targets & layout
  await page
    .getByRole('button', { name: /^Preview / })
    .first()
    .tap()
  const examModal = await expectFullPagePdf(page)
  await expect(
    examModal.locator('[data-pdf-viewer="custom"][data-pdf-src*="/files/exams/"]')
  ).toBeVisible()
  await expect(examModal.locator('canvas[aria-label="Page 1"]')).toBeVisible()
  await expectStrictMobileLayout(page, 'student /exams [narrow-360, fullscreen PDF modal]')
  await examModal.getByRole('button', { name: 'Close preview' }).tap()
  await expect(examModal).toBeHidden()

  // Navigate to exam detail / preview page
  await auditRouteAcrossViewports(page, `${STUDENT_URL}${seeded.examPath}`, 'student /exams/:slug')
})

test('filters packs and previews sheets on a phone', async ({ page, archive: seeded }) => {
  await auditRouteAcrossViewports(page, `${STUDENT_URL}/courses`, 'student /courses')

  // Open mobile Filters bottom drawer on /courses (360px) and select semester S5
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: /^Filters/ }).tap()
  const courseFiltersDrawer = page.getByRole('dialog', { name: 'Filters' })
  await expect(courseFiltersDrawer).toBeVisible()
  await expect(courseFiltersDrawer).toHaveAttribute('data-side', 'bottom')
  await expectStrictMobileLayout(page, 'student /courses [narrow-360, filters drawer open]')
  await courseFiltersDrawer.getByRole('combobox', { name: 'Filter by semester' }).tap()
  await expectStrictMobileLayout(page, 'student /courses [narrow-360, semester dropdown open]')
  await page.getByRole('option', { name: /^S5\b/ }).tap()
  await courseFiltersDrawer.getByRole('button', { name: /^Show / }).tap()
  await expect(courseFiltersDrawer).toBeHidden()
  await expectStrictMobileLayout(page, 'student /courses?semester=S5 [narrow-360, filtered]')

  // Course pack detail page
  await auditRouteAcrossViewports(
    page,
    `${STUDENT_URL}${seeded.coursePackPath}`,
    'student /courses/:slug'
  )

  // Open fullscreen PDF modal from mobile course sheet and verify zero overflow & touch targets
  await page.setViewportSize({ width: 360, height: 800 })
  await page
    .getByRole('button', { name: /^Preview / })
    .first()
    .tap()
  const sheetModal = page.getByRole('dialog')
  await expect(sheetModal).toBeVisible()
  await expect(
    sheetModal.locator('[data-pdf-viewer="custom"][data-pdf-src*="/files/courses/"]')
  ).toBeVisible()
  await expect(sheetModal.locator('canvas[aria-label="Page 1"]')).toBeVisible()
  await expectStrictMobileLayout(page, 'student /courses/:slug [narrow-360, fullscreen PDF modal]')
  await sheetModal.getByRole('button', { name: 'Close preview' }).tap()
  await expect(sheetModal).toBeHidden()
})

test('filters material hubs on a phone', async ({ page, archive: seeded }) => {
  await auditRouteAcrossViewports(page, `${STUDENT_URL}/materials`, 'student /materials')

  await page.setViewportSize({ width: 360, height: 800 })
  await page
    .getByRole('group', { name: 'Quick filter' })
    .getByRole('button', { name: 'With PhD Exams', exact: true })
    .tap()
  await expectStrictMobileLayout(page, 'student /materials [narrow-360, exams scope]')

  await auditRouteAcrossViewports(
    page,
    `${STUDENT_URL}/materials/${seeded.materialSlug}`,
    'student /materials/:slug'
  )
})

test('submits files on a narrow phone', async ({ page, archive: _archive }) => {
  await auditRouteAcrossViewports(page, `${STUDENT_URL}/contribute`, 'student /contribute')

  // Interactive progressive mode chooser -> form -> Change -> Files & note submission on 360px
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('button', { name: /Text or link/i }).tap()
  await expectStrictMobileLayout(page, 'student /contribute [narrow-360, text mode form]')

  await page.getByRole('button', { name: 'All options' }).tap()
  await page.getByRole('button', { name: /Files & note/i }).tap()
  await page.getByRole('button', { name: 'Send contribution' }).tap()
  await expect(page.getByRole('alert')).toBeVisible()
  await expectStrictMobileLayout(page, 'student /contribute [narrow-360, validation alert]')

  await page.locator('input[type="file"]').setInputFiles({
    name: 'mobile_scan_2025_very_long_filename_to_verify_truncation.pdf',
    mimeType: 'application/pdf',
    buffer: SAMPLE_PDF_BUFFER
  })
  await page
    .getByLabel('Notes, links, or request')
    .fill('Mobile contribution note from narrow 360px screen')
  await expectStrictMobileLayout(page, 'student /contribute [narrow-360, file attached]')

  await page.getByRole('button', { name: 'Send contribution' }).tap()
  await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
  await expectStrictMobileLayout(page, 'student /contribute [narrow-360, success receipt]')
})

test('renders the mobile missing page in both directions', async ({ page, archive: _archive }) => {
  // Global 404 Page Not Found audit across mobile viewports (EN LTR + AR RTL)
  await auditRouteAcrossViewports(
    page,
    `${STUDENT_URL}/this-page-does-not-exist`,
    'student 404 page'
  )
})
