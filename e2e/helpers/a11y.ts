import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

interface AxeViolationSummary {
  id: string
  impact: string | null | undefined
  help: string
  nodes: { target: string; html: string; summary: string | undefined }[]
}

async function waitForTransitionsToSettle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const finiteAnimations = document
      .getAnimations()
      // Scroll-driven animations only finish when their target leaves the viewport.
      .filter((animation) => animation.timeline === document.timeline)
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(
      finiteAnimations.map((animation) => animation.finished.catch(() => undefined))
    )
  })
}

async function setDocumentTheme(page: Page, theme: 'light' | 'dark'): Promise<void> {
  await page.evaluate((nextTheme) => {
    window.localStorage.setItem('phddz-theme', nextTheme)
    document.documentElement.classList.toggle('dark', nextTheme === 'dark')
    document.documentElement.style.colorScheme = nextTheme
  }, theme)
  await waitForTransitionsToSettle(page)
}

export async function expectAccessible(page: Page, contextLabel: string): Promise<void> {
  await waitForTransitionsToSettle(page)
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()

  const violations: AxeViolationSummary[] = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    help: violation.help,
    nodes: violation.nodes.map((node) => ({
      target: node.target.join(' '),
      html: node.html,
      summary: node.failureSummary
    }))
  }))

  expect(
    violations,
    `Accessibility violations in ${contextLabel}:\n${JSON.stringify(violations, null, 2)}`
  ).toEqual([])
}

export async function expectAccessibleInBothThemes(
  page: Page,
  contextLabel: string
): Promise<void> {
  const startedDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))

  await setDocumentTheme(page, 'light')
  await expectAccessible(page, `${contextLabel} (light mode)`)

  await setDocumentTheme(page, 'dark')
  await expectAccessible(page, `${contextLabel} (dark mode)`)

  await setDocumentTheme(page, startedDark ? 'dark' : 'light')
}
