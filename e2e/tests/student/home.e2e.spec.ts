import { expect, type Page } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { tanstack } from '../../fixtures/runtime'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { expectSsrHtmlContains } from '../../helpers/seo'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../../helpers/ux-ui-audit'

test('shows only published content in accessible landing sections', async ({
  page,
  archive: _archive
}) => {
  await page.goto(`${STUDENT_URL}/`)
  await expect(
    page.getByRole('heading', {
      name: 'Clean Algerian PhD Exams & Course Packs.',
      level: 1
    })
  ).toBeVisible()
  await expect(page.getByText('3 PhD Exams · 3 Course Packs · 2 Universities')).toBeVisible()

  // CON-6: inactive university (Oran 1) and empty material never appear on arrival
  await expect(page.getByRole('link', { name: /Oran 1/i })).toHaveCount(0)
  await expect(page.getByText('Hidden Empty Material')).toHaveCount(0)

  // Each top-level landing band should fill at least the viewport below the sticky header
  const viewport = page.viewportSize()
  const headerBox = await page.locator('header').boundingBox()
  expect(viewport).not.toBeNull()
  expect(headerBox).not.toBeNull()
  if (!viewport || !headerBox) {
    throw new Error('Expected a measurable viewport and header')
  }
  const minSectionHeight = viewport.height - headerBox.height - 2
  for (const sectionId of [
    'hero-title',
    'workflows-title',
    'hubs-title',
    'activity-title',
    'community-title'
  ]) {
    const sectionBox = await page.locator(`section[aria-labelledby="${sectionId}"]`).boundingBox()
    expect(sectionBox).not.toBeNull()
    expect(sectionBox?.height).toBeGreaterThanOrEqual(minSectionHeight)
  }

  // Audit / Smart Landing Hub in Light and Dark modes (English LTR)
  await expectAccessibleInBothThemes(page, 'student / (Smart Landing Hub, English LTR)')
  await expectUxUiCompliance(page, 'student / (Smart Landing Hub, English LTR)', {
    requireSkipLink: true
  })
  await expectVisibleKeyboardFocus(page, 'student / (Smart Landing Hub, English LTR)')
})

async function expectStudyLibrariesAtHeader(page: Page) {
  const section = page.locator('section[aria-labelledby="workflows-title"]')
  await expect
    .poll(() => section.evaluate((el) => Math.round(el.getBoundingClientRect().top)))
    .toBe(56)
  const navigation = page.getByRole('navigation', { name: 'Landing page sections' })
  await expect(navigation.getByRole('link', { name: 'Study Libraries' })).toHaveAttribute(
    'aria-current',
    'location'
  )
}

if (tanstack) {
  test('scrolls the homepage normally without a section rail', async ({
    page,
    archive: _archive
  }) => {
    await page.goto(`${STUDENT_URL}/`)
    await expect(page.getByRole('navigation', { name: 'Landing page sections' })).toHaveCount(0)
    await page.getByRole('heading', { level: 1 }).hover()
    await page.mouse.wheel(0, 60)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(60)
  })
} else {
  test('aligns wheel and rail navigation below the sticky header', async ({
    page,
    archive: _archive
  }) => {
    await page.goto(`${STUDENT_URL}/`)

    const scrollPaddingTop = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollPaddingTop
    )
    expect(scrollPaddingTop).toBe('56px')

    const wayfindingNav = page.getByRole('navigation', { name: 'Landing page sections' })
    await expect(wayfindingNav.getByRole('link', { name: 'Search Archive' })).toHaveAttribute(
      'aria-current',
      'location'
    )

    // The initial active link is already in the SSR response. Wait for the
    // landing island to hydrate before sending the single wheel gesture.
    await expect(
      page.locator('astro-island:not([ssr])').filter({ has: wayfindingNav })
    ).toBeAttached()
    await page.getByRole('heading', { level: 1 }).hover()
    await page.mouse.wheel(0, 60)
    await expectStudyLibrariesAtHeader(page)

    await page.mouse.wheel(0, -60)
    await expect.poll(async () => page.evaluate(() => Math.round(window.scrollY))).toBe(0)
    await expect(wayfindingNav.getByRole('link', { name: 'Search Archive' })).toHaveAttribute(
      'aria-current',
      'location'
    )

    // Wayfinding rail dot click uses the same fast aligned scroll
    await wayfindingNav.getByRole('link', { name: 'Study Libraries' }).click()
    await expectStudyLibrariesAtHeader(page)
    const stickyHeaderTop = await page
      .locator('header')
      .evaluate((el) => Math.round(el.getBoundingClientRect().top))
    expect(stickyHeaderTop).toBe(0)
  })
}

async function openSemester(page: Page) {
  const semester = page.getByRole('link', { name: 'Browse S5 course packs' })
  await semester.scrollIntoViewIfNeeded()
  await expect(semester).toBeInViewport()
  await semester.click()
  await expect(page).toHaveURL(`${STUDENT_URL}/courses?semester=S5`)
  await expect(page.getByRole('heading', { name: 'Course Packs', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Compilation' })).toBeVisible()
}

test('opens a semester and searches the archive by alias in both languages', async ({
  page,
  archive: _archive
}) => {
  await page.goto(`${STUDENT_URL}/`)
  await openSemester(page)

  // Return to / via logo link and verify instant multi-term search + normal scroll behavior
  await page.getByRole('link', { name: 'PhDDZ', exact: true }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/`)
  await page.getByRole('button', { name: 'Compilation S5', exact: true }).click()
  await expect(page).toHaveURL(/\/\?q=Compilation/)
  await expect(page.getByRole('heading', { name: 'University Course Packs (1)' })).toBeVisible()
  const searchScrollBefore = await page.evaluate(() => Math.round(window.scrollY))
  await page.mouse.wheel(0, 60)
  await expect
    .poll(async () => (await page.evaluate(() => Math.round(window.scrollY))) - searchScrollBefore)
    .toBeLessThan(120)

  // Keyboard shortcut '/' focuses search input; category search aliases match live (US-1.3)
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/`)
  await page.keyboard.press('/')
  const searchInput = page.getByRole('searchbox', { name: 'Search archive' })
  await expect(searchInput).toBeFocused()

  await searchInput.fill('Bab Ezzouar complexite')
  await expect(page.getByRole('heading', { name: 'PhD Entrance Exams (2)' })).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'PhD Entrance Exams (2)' }).getByRole('listitem').first()
  ).toContainText('Algorithms')

  await searchInput.fill('الخوارزميات')
  await expect(page.getByText('Matching Material Hubs:')).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'PhD Entrance Exams (1)' }).getByRole('listitem').first()
  ).toContainText('Algorithms')

  // Zero matches show clear fallback links
  await searchInput.fill('quantum photonics 2099')
  await expect(page.getByText('No matching exams or course packs')).toBeVisible()

  await page
    .getByLabel('Instant search results')
    .getByRole('button', { name: 'Clear search' })
    .click()
  await page.getByRole('button', { name: 'Change language' }).click()
  await page.getByRole('menuitem', { name: 'Arabic' }).click()
  await expect(
    page.getByRole('heading', {
      name: 'امتحانات الدكتوراه وحزم الدروس الجامعية بالجزائر، مؤرشفة بنظافة.',
      level: 1
    })
  ).toBeVisible()

  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/`, [
    'lang="ar"',
    'dir="rtl"',
    'امتحانات الدكتوراه وحزم الدروس الجامعية بالجزائر، مؤرشفة بنظافة.'
  ])
  await expectAccessibleInBothThemes(page, 'student / (Smart Landing Hub, Arabic RTL)')
  await expectUxUiCompliance(page, 'student / (Smart Landing Hub, Arabic RTL)', {
    requireSkipLink: true
  })
})
