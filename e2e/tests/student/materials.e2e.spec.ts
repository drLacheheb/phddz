import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectSsrHtmlContains } from '../../helpers/seo'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

test('links exams and courses to their non-empty material hubs', async ({
  page,
  archive: seeded
}) => {
  // US-3.4 milestone: clicking a Material tag on a PhD exam opens that Material Hub directly
  await page.goto(`${STUDENT_URL}/exams/${seeded.aiCoeff3.id}`)
  await page.getByRole('link', { name: 'Machine Learning', exact: true }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/materials/machine-learning`)
  await expect(page.getByRole('heading', { name: 'Machine Learning', level: 1 })).toBeVisible()
  await expect(page.getByText('2 PhD Exams · 1 Course Pack')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'PhD Entrance Exams (2)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Artificial Intelligence' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Data Science' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'University Course Packs (1)' })).toBeVisible()
  const mlCoursesList = page.getByRole('list', {
    name: 'University course packs for Machine Learning'
  })
  await expect(mlCoursesList.getByRole('link', { name: 'USTHB' })).toBeVisible()
  await expect(mlCoursesList.getByText('S7', { exact: true })).toBeVisible()
  await expect(mlCoursesList.getByText('2024/2025 · FR · LMD')).toBeVisible()

  await expectAccessibleInBothThemes(page, 'student /materials/[slug] (Machine Learning hub)')
  await expectUxUiCompliance(page, 'student /materials/[slug] (Machine Learning hub)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Course-only hub via Course Pack header link omits empty PhD Exams section (CON-6)
  await page.goto(`${STUDENT_URL}/courses/${seeded.compilationPack.id}`)
  await page.getByRole('link', { name: 'Study Compilation Hub' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/materials/compilation`)
  await expect(page.getByRole('heading', { name: 'Compilation', level: 1 })).toBeVisible()
  await expect(page.getByText('0 PhD Exams · 1 Course Pack')).toBeVisible()
  await expect(page.getByRole('heading', { name: /^PhD Entrance Exams/ })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'University Course Packs (1)' })).toBeVisible()

  // Exam-only hub clicked directly from /exams row tag omits empty Course Packs section (CON-6)
  await page.goto(`${STUDENT_URL}/exams`)
  await page
    .getByRole('list', { name: 'Exam papers list' })
    .getByRole('link', { name: 'Algorithms', exact: true })
    .click()
  await expect(page).toHaveURL(`${STUDENT_URL}/materials/algorithms`)
  await expect(page.getByRole('heading', { name: 'PhD Entrance Exams (1)' })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^University Course Packs/ })).toHaveCount(0)
})

test('excludes unpublished materials from navigation and filtered results', async ({
  page,
  archive: _archive
}) => {
  // CON-6: unused material and nonexistent hub both return 404
  const unusedRes = await page.goto(`${STUDENT_URL}/materials/hidden-empty-material`)
  expect(unusedRes?.status()).toBe(404)
  await expect(page.getByText('Material not found')).toBeVisible()
  await expectUxUiCompliance(page, 'student /materials/hidden-empty-material (404)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Browse /materials directory via primary navigation and verify counts, filters, and CON-6
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Materials', exact: true })
    .click()
  await expect(page).toHaveURL(`${STUDENT_URL}/materials`)
  await expect(page.getByRole('heading', { name: 'Materials', level: 1 })).toBeVisible()
  await expect(page.getByText('5 materials')).toBeVisible()
  await expect(page.getByText('Hidden Empty Material')).toHaveCount(0)

  await expectAccessibleInBothThemes(page, 'student /materials (English LTR)')
  await expectUxUiCompliance(page, 'student /materials (English LTR)', {
    requireSkipLink: true,
    requireActiveNav: true
  })

  // Quick filter toggles & search
  const scopeGroup = page.getByRole('group', { name: 'Quick filter' })
  await scopeGroup.getByRole('button', { name: 'With PhD Exams', exact: true }).click()
  await expect(page.getByText('3 of 5 materials')).toBeVisible()
  await expect(page).toHaveURL(/only=exams/)
  await expect(page.getByRole('heading', { name: 'Compilation' })).toHaveCount(0)

  await scopeGroup.getByRole('button', { name: 'With Courses', exact: true }).click()
  await expect(page.getByText('3 of 5 materials')).toBeVisible()
  await expect(page).toHaveURL(/only=courses/)
  await expect(page.getByRole('heading', { name: 'Algorithms' })).toHaveCount(0)

  await page.getByRole('searchbox', { name: 'Filter materials' }).fill('comp')
  await expect(page.getByText('1 of 5 materials')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compilation' })).toBeVisible()

  await page.getByRole('searchbox', { name: 'Filter materials' }).fill('')
  await scopeGroup.getByRole('button', { name: 'All', exact: true }).click()
  await expect(page.getByText('5 materials')).toBeVisible()

  // Switch to Arabic (RTL), confirm SSR HTML renders Arabic directly, and audit WCAG
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(page.getByRole('heading', { name: 'المقاييس', level: 1 })).toBeVisible()
  await expect(page.getByText('5 مقاييس')).toBeVisible()

  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/materials`, [
    'lang="ar"',
    'dir="rtl"',
    'المقاييس'
  ])
  await expectAccessibleInBothThemes(page, 'student /materials (Arabic RTL)')
  await expectUxUiCompliance(page, 'student /materials (Arabic RTL)', {
    requireSkipLink: true,
    requireActiveNav: true
  })
})
