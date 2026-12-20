import { expect, type Page } from '@playwright/test'

import { runAudit } from './browser-audit'

export type MobileLayoutIssueCode =
  | 'DOCUMENT_OVERFLOW'
  | 'VIEWPORT_BLEED'
  | 'TEXT_CLIPPED'
  | 'ELEMENT_OVERLAP'
  | 'OCCLUDED_CONTROL'
  | 'FONT_TOO_SMALL'
  | 'BODY_FONT_TOO_SMALL'
  | 'INPUT_ZOOM_RISK'
  | 'HEADING_SCALE'
  | 'TOUCH_TARGET_TOO_SMALL'
  | 'HEADER_CHROME'
  | 'HEADER_OVERLAPS_MAIN'
  | 'CARD_ALIGNMENT'
  | 'EDGE_GUTTER'
  | 'RTL_MIRRORING'
  | 'CRAMPED_MOBILE_DRAWER'
  | 'CONTROL_OVERSIZED'
  | 'CHROME_BUDGET_EXCEEDED'

export interface MobileLayoutIssue {
  code: MobileLayoutIssueCode
  selector: string
  message: string
  details?: Record<string, number | string>
}

export interface MobileLayoutAuditOptions {
  /** Minimum computed font-size (px) allowed on any visible text element. Default: 12. */
  minFontSizePx?: number
  /** Minimum computed font-size (px) for body paragraphs inside main. Default: 14. */
  minBodyFontSizePx?: number
  /** Minimum computed font-size (px) for text inputs/selects/textareas (prevents iOS zoom). Default: 16. */
  minInputFontSizePx?: number
  /** Minimum width and height (px) for standard interactive controls. Default: 28. */
  minTouchTargetPx?: number
  /** Minimum width and height (px) for compact tag badges and inline links (WCAG 2.2 AA SC 2.5.8). Default: 24. */
  minCompactTargetPx?: number
  /** Maximum height (px) allowed for clickable tag badges on mobile. Default: 34. */
  maxBadgeHeightPx?: number
  /** Maximum height (px) allowed for single-line buttons, selects, toggles, and text inputs. Default: 48. */
  maxSingleLineControlHeightPx?: number
  /** Maximum height (px) allowed for an archive filter toolbar section above a list on mobile. Default: 145. */
  maxFilterSectionHeightPx?: number
  /** Maximum ratio of viewport height before the first archive list item must start above the fold. Default: 0.56. */
  maxFirstListItemTopRatio?: number
  /** Maximum height (px) allowed for the top sticky header on mobile. Default: 72. */
  maxHeaderHeightPx?: number
  /** Minimum horizontal edge inset (px) for interactive controls and headings. Default: 8. */
  minEdgeGutterPx?: number
  /** Skip checking main-content top vs header bottom (e.g. when intentionally scrolled). */
  allowScrolled?: boolean
}

const DEFAULT_OPTIONS: Required<MobileLayoutAuditOptions> = {
  minFontSizePx: 12,
  minBodyFontSizePx: 14,
  minInputFontSizePx: 16,
  minTouchTargetPx: 28,
  minCompactTargetPx: 24,
  maxBadgeHeightPx: 34,
  maxSingleLineControlHeightPx: 48,
  maxFilterSectionHeightPx: 145,
  maxFirstListItemTopRatio: 0.56,
  maxHeaderHeightPx: 72,
  minEdgeGutterPx: 8,
  allowScrolled: false
}

async function waitForLayoutReady(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const finiteAnimations = document
      .getAnimations()
      .filter((animation) => animation.timeline === document.timeline)
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
    await Promise.all(
      finiteAnimations.map((animation) => animation.finished.catch(() => undefined))
    )
    await new Promise((resolve) => requestAnimationFrame(resolve))
  })
}

export async function collectMobileLayoutIssues(
  page: Page,
  options: MobileLayoutAuditOptions = {}
): Promise<MobileLayoutIssue[]> {
  const config: Required<MobileLayoutAuditOptions> = { ...DEFAULT_OPTIONS, ...options }
  await waitForLayoutReady(page)

  return runAudit(page, 'mobile', config)
}

export async function expectStrictMobileLayout(
  page: Page,
  contextLabel: string,
  options: MobileLayoutAuditOptions = {}
): Promise<void> {
  const issues = await collectMobileLayoutIssues(page, options)
  expect(
    issues,
    `Strict mobile layout violations in ${contextLabel}:\n${JSON.stringify(issues, null, 2)}`
  ).toEqual([])
}
