import { expect, type Page, test } from '@playwright/test'

import { expectAccessible } from '../helpers/a11y'
import { expectStrictMobileLayout } from '../helpers/mobile-layout'
import { expectValidSeoPage } from '../helpers/seo'
import { expectUxUiCompliance } from '../helpers/ux-ui-audit'

const ADMIN_EMAIL = 'curator@phddz.org'
const ADMIN_PASSWORD = 'strongpassword123'
const ADMIN_NAME = 'PhDDZ Curator'
const STUDENT_URL = 'http://127.0.0.1:4322'
const SAMPLE_PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')

async function signInAsAdmin(page: Page): Promise<void> {
  await page.goto('/login')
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
}

async function createCategory(
  page: Page,
  kind: 'universities' | 'materials' | 'specialties',
  name: string
): Promise<{ id: string; name: string }> {
  const res = await page.request.post(`/api/admin/categories/${kind}`, { data: { name } })
  expect(res.status()).toBe(201)
  return (await res.json()) as { id: string; name: string }
}

test.describe('PhDDZ Pagination (Student & Admin Desktop + Strict Mobile)', () => {
  test('paginates Student /exams, sitemap.xml, Admin /exams, and Admin /categories cleanly across desktop and 360px mobile', async ({
    browser
  }) => {
    test.setTimeout(60_000)
    const adminContext = await browser.newContext()
    const adminPage = await adminContext.newPage()
    await signInAsAdmin(adminPage)

    const createdExamIds: string[] = []
    const createdUniIds: string[] = []
    let tempSpecId: string | null = null
    let tempMatId: string | null = null

    try {
      const spec = await createCategory(adminPage, 'specialties', 'Pagination Test Specialty')
      tempSpecId = spec.id
      const mat = await createCategory(adminPage, 'materials', 'Pagination Test Material')
      tempMatId = mat.id

      // Seed 12 temporary universities so /categories spans 2 pages (10 per page)
      for (let i = 1; i <= 12; i++) {
        const uni = await createCategory(
          adminPage,
          'universities',
          `Pagination Uni ${String(i).padStart(2, '0')}`
        )
        createdUniIds.push(uni.id)
      }

      // Seed 14 temporary exams so /exams spans 2 pages (12 per page)
      for (let i = 0; i < 14; i++) {
        const uniId = createdUniIds[i % createdUniIds.length] ?? ''
        const res = await adminPage.request.post('/api/admin/exams', {
          multipart: {
            universityId: uniId,
            specialtyId: spec.id,
            year: String(2018 + (i % 8)),
            coeff: i % 2 === 0 ? '3' : '1',
            language: i % 2 === 0 ? 'FR' : 'EN',
            materialIds: JSON.stringify([mat.id]),
            file: {
              name: `pagination-exam-${String(i + 1)}.pdf`,
              mimeType: 'application/pdf',
              buffer: SAMPLE_PDF
            }
          }
        })
        expect(res.status()).toBe(201)
        const created = (await res.json()) as { id: string }
        createdExamIds.push(created.id)
      }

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

      // 3. Student /exams pagination (desktop, SSR ?page=2, back button, filter reset, sitemap, mobile + AR RTL)
      const studentContext = await browser.newContext()
      const studentPage = await studentContext.newPage()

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
      const sitemapRes = await studentContext.request.get(`${STUDENT_URL}/sitemap.xml`)
      expect(sitemapRes.status()).toBe(200)
      const sitemapXml = await sitemapRes.text()
      for (const examId of createdExamIds) {
        expect(sitemapXml).toContain(`-${examId}</loc>`)
      }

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

      await studentContext.close()
    } finally {
      for (const examId of createdExamIds) {
        await adminPage.request.delete(`/api/admin/exams/${examId}`)
      }
      for (const uniId of createdUniIds) {
        await adminPage.request.delete(`/api/admin/categories/universities/${uniId}`)
      }
      if (tempSpecId) {
        await adminPage.request.delete(`/api/admin/categories/specialties/${tempSpecId}`)
      }
      if (tempMatId) {
        await adminPage.request.delete(`/api/admin/categories/materials/${tempMatId}`)
      }
      await adminContext.close()
    }
  })
})
