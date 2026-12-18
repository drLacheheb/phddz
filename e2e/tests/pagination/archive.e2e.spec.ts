import { type APIRequestContext, expect } from '@playwright/test'

import { ensureCategory } from '../../fixtures/archive'
import { SAMPLE_PDF_BUFFER, STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessible } from '../../helpers/a11y'
import { expectStrictMobileLayout } from '../../helpers/mobile-layout'
import { expectValidSeoPage } from '../../helpers/seo'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

async function publishPageOfExams(
  request: APIRequestContext,
  createdUniIds: string[],
  categories: { spec: string; mat: string }
) {
  const createdExamIds: string[] = []
  // Seed 14 temporary exams so /exams spans 2 pages (12 per page)
  for (let i = 0; i < 14; i++) {
    const uniId = createdUniIds[i % createdUniIds.length] ?? ''
    const res = await request.post('/api/admin/exams', {
      multipart: {
        universityId: uniId,
        specialtyId: categories.spec,
        year: String(2018 + (i % 8)),
        coeff: i % 2 === 0 ? '3' : '1',
        language: i % 2 === 0 ? 'FR' : 'EN',
        materialIds: JSON.stringify([categories.mat]),
        file: {
          name: `pagination-exam-${String(i + 1)}.pdf`,
          mimeType: 'application/pdf',
          buffer: SAMPLE_PDF_BUFFER
        }
      }
    })
    expect(res.status()).toBe(201)
    const created = (await res.json()) as { id: string }
    createdExamIds.push(created.id)
  }

  return createdExamIds
}

async function seedPagination(request: APIRequestContext) {
  const createdUniIds: string[] = []
  const spec = await ensureCategory(request, 'specialties', 'Pagination Test Specialty')

  const mat = await ensureCategory(request, 'materials', 'Pagination Test Material')

  // Seed 12 temporary universities so /categories spans 2 pages (10 per page)
  for (let i = 1; i <= 12; i++) {
    const uni = await ensureCategory(
      request,
      'universities',
      `Pagination Uni ${String(i).padStart(2, '0')}`
    )
    createdUniIds.push(uni.id)
  }

  const createdExamIds = await publishPageOfExams(request, createdUniIds, {
    spec: spec.id,
    mat: mat.id
  })
  return { createdExamIds, tempSpecId: spec.id }
}

test('paginates admin exams and categories and resets after filtering', async ({ adminPage }) => {
  await seedPagination(adminPage.request)
  // 1. Admin /exams pagination on desktop
  await adminPage.goto('/exams')
  const adminPagination = adminPage.locator('[data-slot="pagination-bar"]')
  await expect(adminPagination).toBeVisible()
  await expect(adminPagination.getByText(/^Showing 1 to 12 of /)).toBeVisible()
  await expect(adminPage.locator('tbody tr')).toHaveCount(12)

  await adminPagination.getByRole('button', { name: 'Go to page 2' }).click()
  await expect(adminPage).toHaveURL(/page=2/)
  await expect(adminPagination.getByText(/^Showing 13 to /)).toBeVisible()
  await expectAccessible(adminPage, 'admin /exams?page=2')
  await expectUxUiCompliance(adminPage, 'admin /exams?page=2', { requireActiveNav: true })

  // Filtering on Admin /exams from page 2 resets back to page 1
  await adminPage.getByRole('searchbox').fill('Pagination Uni 01')
  await expect(adminPage).not.toHaveURL(/page=2/)

  // 2. Admin /categories pagination (10 per page)
  await adminPage.goto('/categories')
  const catPagination = adminPage.locator('[data-slot="pagination-bar"]')
  await expect(catPagination).toBeVisible()
  await expect(catPagination.getByText(/^Showing 1 to 10 of /)).toBeVisible()
  await catPagination.getByRole('button', { name: 'Go to page 2' }).click()
  await expect(adminPage).toHaveURL(/page=2/)
  await expect(catPagination.getByText(/^Showing 11 to /)).toBeVisible()

  // Admin mobile 360px adapts page size to 8 rows and passes strict mobile layout check
  await adminPage.setViewportSize({ width: 360, height: 800 })
  await adminPage.goto('/exams')
  await expect(adminPage.locator('tbody tr')).toHaveCount(8)
  await adminPage.goto('/exams?page=2')
  await expect(adminPage.locator('[data-slot="pagination-bar"]')).toBeVisible()
  await expectStrictMobileLayout(adminPage, 'admin /exams?page=2 [narrow-360]')
})

test('restores page one on Back and lists every exam in the sitemap', async ({
  adminRequest,
  page: studentPage
}) => {
  const { createdExamIds } = await seedPagination(adminRequest)
  await studentPage.goto(`${STUDENT_URL}/exams`)
  await expectValidSeoPage(studentPage, {
    canonicalUrl: `${STUDENT_URL}/exams`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedPrevUrl: null,
    expectedNextUrl: `${STUDENT_URL}/exams?page=2`,
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })
  const studentPagination = studentPage.locator('[data-slot="pagination-bar"]')
  await expect(studentPagination).toBeVisible()
  await expect(studentPagination.getByText(/^Showing 1 to 12 of /)).toBeVisible()
  await expect(
    studentPage.getByRole('list', { name: 'Exam papers list' }).locator('[data-slot="item"]')
  ).toHaveCount(12)

  // Navigate to page 2 via numbered link
  await studentPagination.getByRole('link', { name: 'Go to page 2' }).click()
  await expect(studentPage).toHaveURL(/\/exams\?page=2/)
  await expect(studentPagination.getByText(/^Showing 13 to /)).toBeVisible()
  await expectAccessible(studentPage, 'student /exams?page=2 (Desktop EN)')
  await expectUxUiCompliance(studentPage, 'student /exams?page=2 (Desktop EN)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Browser Back returns to Page 1 cleanly
  await studentPage.goBack()
  await expect(studentPage).toHaveURL(`${STUDENT_URL}/exams`)
  await expect(studentPagination.getByText(/^Showing 1 to 12 of /)).toBeVisible()

  // Direct SSR load of /exams?page=2 renders page 2 immediately with indexable self-canonical SEO
  await studentPage.goto(`${STUDENT_URL}/exams?page=2`)
  await expect(studentPagination.getByText(/^Showing 13 to /)).toBeVisible()
  const page2Seo = await expectValidSeoPage(studentPage, {
    canonicalUrl: `${STUDENT_URL}/exams?page=2`,
    ogType: 'website',
    robotsPolicy: 'index',
    expectedPrevUrl: `${STUDENT_URL}/exams`,
    expectedSchemaTypes: ['WebSite', 'CollectionPage']
  })
  expect(page2Seo.title).toContain('Page 2')

  // Applying a filter from page 2 resets back to page 1
  await studentPage
    .getByRole('group', { name: 'Filter by coefficient' })
    .getByRole('button', { name: 'Coeff 3', exact: true })
    .click()
  await expect(studentPage).toHaveURL(/coeff=3/)
  await expect(studentPage).not.toHaveURL(/page=2/)

  // Verify sitemap.xml indexes ALL seeded exams across pages (not truncated to page 1)
  const sitemapRes = await studentPage.request.get(`${STUDENT_URL}/sitemap.xml`)
  expect(sitemapRes.status()).toBe(200)
  const sitemapXml = await sitemapRes.text()
  for (const examId of createdExamIds) {
    expect(sitemapXml).toContain(`-${examId}</loc>`)
  }
})

test('clamps pagination on resize and mirrors controls in Arabic', async ({
  adminRequest,
  page: studentPage
}) => {
  const { tempSpecId } = await seedPagination(adminRequest)
  const studentPagination = studentPage.locator('[data-slot="pagination-bar"]')

  // Strict 360px mobile adapts page size to 8 items and audits EN LTR and AR RTL
  await studentPage.setViewportSize({ width: 360, height: 800 })
  await studentPage.goto(`${STUDENT_URL}/exams`)
  const studentExamItems = studentPage
    .getByRole('list', { name: 'Exam papers list' })
    .locator('[data-slot="item"]')
  await expect(studentExamItems).toHaveCount(8)

  await studentPage.goto(`${STUDENT_URL}/exams?page=2`)
  await expect(studentPagination.getByText(/^Page 2 of /)).toBeVisible()
  await expectStrictMobileLayout(studentPage, 'student /exams?page=2 [narrow-360, EN LTR]')

  // Live resize from mobile (8/page) on page 2 to tall desktop (20/page) expands items and clamps URL
  await studentPage.goto(`${STUDENT_URL}/exams?specialtyId=${tempSpecId}&page=2`)
  await expect(studentExamItems).toHaveCount(6)
  await expect(studentPagination.getByText('Page 2 of 2')).toBeVisible()
  await studentPage.setViewportSize({ width: 1920, height: 1080 })
  await expect(studentExamItems).toHaveCount(14)
  await expect(studentPage).not.toHaveURL(/page=2/)
  await expect(studentPagination).toHaveCount(0)

  // Return to 360px mobile for AR RTL pagination layout audit
  await studentPage.setViewportSize({ width: 360, height: 800 })
  await studentPage.goto(`${STUDENT_URL}/exams?page=2`)
  await expect(studentPagination.getByText(/^Page 2 of /)).toBeVisible()
  await studentPage.getByRole('button', { name: 'Change language' }).click()
  await studentPage.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(studentPage.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(studentPagination.getByText(/^صفحة 2 من /)).toBeVisible()
  await expectStrictMobileLayout(studentPage, 'student /exams?page=2 [narrow-360, AR RTL]')
})
