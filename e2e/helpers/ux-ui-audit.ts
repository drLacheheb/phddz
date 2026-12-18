import { expect, type Page } from '@playwright/test'

import { runAudit } from './browser-audit'

export type UxUiIssueCode =
  | 'LANDMARK_MAIN_COUNT'
  | 'H1_COUNT'
  | 'HEADING_LEVEL_SKIP'
  | 'HEADING_SCALE'
  | 'DOCUMENT_TITLE'
  | 'SKIP_LINK_MISSING'
  | 'ACTIVE_NAV_CURRENT'
  | 'DEAD_LINK'
  | 'UNLABELED_CONTROL'
  | 'FONT_FLOOR'
  | 'INPUT_FONT_FLOOR'
  | 'PROSE_MEASURE_TOO_WIDE'
  | 'COMPETING_PRIMARY_CTAS'
  | 'NESTED_BORDERS'
  | 'HORIZONTAL_OVERFLOW'
  | 'UNINTENDED_SCROLLBAR'
  | 'DIR_LANG_MISMATCH'

export interface UxUiIssue {
  code: UxUiIssueCode
  book: string
  selector: string
  message: string
}

export interface UxUiAuditOptions {
  /** Require a working skip-to-main-content anchor pointing to an existing element id. */
  requireSkipLink?: boolean
  /** Require an active nav link with aria-current="page" inside a visible <nav>. */
  requireActiveNav?: boolean
  /** Minimum computed font-size (px) on any visible text element. Default: 12. */
  minFontSizePx?: number
  /** Minimum computed font-size (px) on desktop text inputs/selects/textareas. Default: 14. */
  minDesktopInputFontSizePx?: number
  /** Minimum computed font-size (px) on mobile text inputs/selects/textareas. Default: 16. */
  minMobileInputFontSizePx?: number
  /** Maximum rendered width (px) for long prose paragraphs (>= 90 chars). Default: 820 (~75ch). */
  maxProseWidthPx?: number
  /** Maximum nested bordered container depth allowed before flagging box-in-box clutter. Default: 2. */
  maxNestedBorders?: number
}

const DEFAULT_OPTIONS: Required<UxUiAuditOptions> = {
  requireSkipLink: false,
  requireActiveNav: false,
  minFontSizePx: 12,
  minDesktopInputFontSizePx: 14,
  minMobileInputFontSizePx: 16,
  maxProseWidthPx: 820,
  maxNestedBorders: 2
}

async function waitForPageReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
}

export async function collectUxUiIssues(
  page: Page,
  options: UxUiAuditOptions = {}
): Promise<UxUiIssue[]> {
  const config: Required<UxUiAuditOptions> = { ...DEFAULT_OPTIONS, ...options }
  await waitForPageReady(page)

  return runAudit(page, 'ux', config)
}

export async function expectUxUiCompliance(
  page: Page,
  contextLabel: string,
  options: UxUiAuditOptions = {}
): Promise<void> {
  const issues = await collectUxUiIssues(page, options)
  const summary = issues
    .map((issue) => `[${issue.code}] (${issue.book}) ${issue.selector}: ${issue.message}`)
    .join('\n')

  expect(
    issues,
    `UX/UI book compliance failed for ${contextLabel} (${String(issues.length)} issue${issues.length === 1 ? '' : 's'}):\n${summary}`
  ).toEqual([])
}

function resetFocus() {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur()
  }
}

export async function expectVisibleKeyboardFocus(page: Page, contextLabel: string): Promise<void> {
  await page.evaluate(resetFocus)

  let foundVisibleFocus = false
  for (let step = 0; step < 4; step++) {
    await page.keyboard.press('Tab')
    const check = await page.evaluate(() => {
      const active = document.activeElement
      if (!active || active === document.body || active === document.documentElement) {
        return { focused: false, visibleRing: false, tag: 'body' }
      }
      const rect = active.getBoundingClientRect()
      if (rect.width <= 1 || rect.height <= 1) {
        return { focused: false, visibleRing: false, tag: active.tagName.toLowerCase() }
      }
      const style = getComputedStyle(active)
      const hasOutline = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      const hasShadow = style.boxShadow !== 'none' && style.boxShadow.length > 0
      const hasBorderHighlight = parseFloat(style.borderTopWidth) > 0
      return {
        focused: true,
        visibleRing: hasOutline || hasShadow || hasBorderHighlight,
        tag: active.tagName.toLowerCase()
      }
    })
    if (check.focused) {
      foundVisibleFocus = check.visibleRing
      break
    }
  }

  expect(
    foundVisibleFocus,
    `Keyboard Tab navigation on ${contextLabel} did not land on an element with a visible focus indicator.`
  ).toBe(true)

  await page.evaluate(resetFocus)
}
