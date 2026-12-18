import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectValidSeoPage } from '../../helpers/seo'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

test('canonicalizes filtered home and exam URLs', async ({ page, archive: _archive }) => {
  // 2. Verify / and /exams canonical metadata & JSON-LD
  await page.goto(`${STUDENT_URL}/`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['Organization', 'WebSite', 'CollectionPage']
  })

  await page.goto(`${STUDENT_URL}/?q=Compilation`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/`,
    ogType: 'website',
    robotsPolicy: 'noindex-follow',
    expectedSchemaTypes: ['Organization', 'WebSite', 'CollectionPage']
  })

  await page.goto(`${STUDENT_URL}/exams`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/exams`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })

  // 3. Verify filtered query URL emits noindex, follow while pointing canonical to /exams
  await page.goto(`${STUDENT_URL}/exams?language=FR`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/exams`,
    ogType: 'website',
    robotsPolicy: 'noindex-follow',
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })
})

test('indexes published course pages and excludes missing packs', async ({
  page,
  archive: seeded
}) => {
  const compilationPath = `/courses/usthb-compilation-s5-2024-2025-${seeded.compilationPack.id}`

  // 3b. Verify /courses and filtered /courses SEO metadata
  await page.goto(`${STUDENT_URL}/courses`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/courses`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })

  await page.goto(`${STUDENT_URL}/courses?semester=S5`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/courses`,
    ogType: 'website',
    robotsPolicy: 'noindex-follow',
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })

  await page.goto(`${STUDENT_URL}${compilationPath}`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}${compilationPath}`,
    ogType: 'article',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['LearningResource', 'BreadcrumbList']
  })

  await page.goto(`${STUDENT_URL}/courses/does-not-exist`)
  await expectValidSeoPage(page, {
    canonicalUrl: null,
    ogType: 'website',
    robotsPolicy: 'noindex-nofollow',
    expectedH1Count: 1
  })
})

test('sets canonical metadata for material hubs and contribution modes', async ({
  page,
  archive: _archive
}) => {
  // 3c. Verify /materials directory and Material Hub SEO metadata
  await page.goto(`${STUDENT_URL}/materials`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/materials`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })

  await page.goto(`${STUDENT_URL}/materials?only=exams`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/materials`,
    ogType: 'website',
    robotsPolicy: 'noindex-follow',
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })

  await page.goto(`${STUDENT_URL}/materials/machine-learning`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/materials/machine-learning`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['CollectionPage', 'BreadcrumbList']
  })

  await page.goto(`${STUDENT_URL}/materials/hidden-empty-material`)
  await expectValidSeoPage(page, {
    canonicalUrl: null,
    ogType: 'website',
    robotsPolicy: 'noindex-nofollow',
    expectedH1Count: 1
  })

  // 3d. Verify /contribute SEO metadata
  await page.goto(`${STUDENT_URL}/contribute`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/contribute`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['WebSite', 'WebPage']
  })

  await page.goto(`${STUDENT_URL}/contribute?mode=file`)
  await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}/contribute`,
    ogType: 'website',
    robotsPolicy: 'noindex-follow',
    expectedSchemaTypes: ['WebSite', 'WebPage']
  })
})

test('gives companion exams distinct titles', async ({ page, archive: seeded }) => {
  const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`
  const coeff1Path = `/exams/usthb-artificial-intelligence-2025-coeff-1-${seeded.aiCoeff1.id}`

  // 4. Verify Coeff 3 and Coeff 1 pages pass SEO checks and have distinct <title> tags
  await page.goto(`${STUDENT_URL}${coeff3Path}`)
  const coeff3Seo = await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}${coeff3Path}`,
    ogType: 'article',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['LearningResource', 'BreadcrumbList']
  })

  await page.goto(`${STUDENT_URL}${coeff1Path}`)
  const coeff1Seo = await expectValidSeoPage(page, {
    canonicalUrl: `${STUDENT_URL}${coeff1Path}`,
    ogType: 'article',
    robotsPolicy: 'index',
    expectedSchemaTypes: ['LearningResource', 'BreadcrumbList']
  })
  expect(coeff3Seo.title).not.toBe(coeff1Seo.title)
})

test('omits canonical links on errors and translates the missing page title', async ({
  page,
  archive: _archive
}) => {
  // 5. Verify entity and global 404 pages return 404, omit canonical, emit noindex, nofollow, and sync title on language toggle
  await page.goto(`${STUDENT_URL}/exams/does-not-exist`)
  await expectValidSeoPage(page, {
    canonicalUrl: null,
    ogType: 'website',
    robotsPolicy: 'noindex-nofollow',
    expectedH1Count: 1
  })

  const globalNotFoundRes = await page.goto(`${STUDENT_URL}/this-page-does-not-exist`)
  expect(globalNotFoundRes?.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible()
  await expectValidSeoPage(page, {
    canonicalUrl: null,
    ogType: 'website',
    robotsPolicy: 'noindex-nofollow',
    expectedH1Count: 1
  })
  await expectAccessibleInBothThemes(page, 'student 404 page (English LTR)')
  await expectUxUiCompliance(page, 'student 404 page (English LTR)', {
    requireSkipLink: true
  })

  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.getByRole('heading', { name: 'الصفحة غير موجودة', level: 1 })).toBeVisible()
  await expect(page).toHaveTitle('الصفحة غير موجودة | PhDDZ')
  await expectAccessibleInBothThemes(page, 'student 404 page (Arabic RTL)')
  await expectUxUiCompliance(page, 'student 404 page (Arabic RTL)', {
    requireSkipLink: true
  })

  await page.getByRole('button', { name: 'تغيير اللغة' }).click()
  await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
  await expect(page).toHaveTitle('Page Not Found | PhDDZ')
  await page.getByRole('link', { name: 'Back to Home' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/`)
})
