import { expect, type Page } from '@playwright/test'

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

  return page.evaluate((cfg: Required<UxUiAuditOptions>): UxUiIssue[] => {
    const issues: UxUiIssue[] = []
    const viewportWidth = window.innerWidth
    const isMobileViewport = viewportWidth < 640

    const describeEl = (el: Element): string => {
      const tag = el.tagName.toLowerCase()
      const id = el.id ? `#${el.id}` : ''
      const slot = el.getAttribute('data-slot')
        ? `[data-slot="${el.getAttribute('data-slot') ?? ''}"]`
        : ''
      const aria = el.getAttribute('aria-label')
        ? `[aria-label="${(el.getAttribute('aria-label') ?? '').slice(0, 32)}"]`
        : ''
      const text = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 28)
      return `${tag}${id}${slot}${aria}${text ? `("${text}")` : ''}`
    }

    const isVisible = (el: Element): boolean => {
      const style = getComputedStyle(el)
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity) === 0
      ) {
        return false
      }
      const rect = el.getBoundingClientRect()
      return rect.width > 1 && rect.height > 1
    }

    const isInsideOverlay = (el: Element): boolean =>
      Boolean(
        el.closest(
          '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="sheet-content"], [data-slot="drawer-popup"]'
        )
      )

    const activeOverlays = Array.from(
      document.querySelectorAll(
        '[role="dialog"], [role="alertdialog"], [data-slot="sheet-content"], [data-slot="drawer-popup"]'
      )
    ).filter((el) => isVisible(el))
    const hasModalOverlay = activeOverlays.length > 0

    // 1. Document title (Krug Ch. 6 Trunk Test)
    const docTitle = document.title.trim()
    if (docTitle.length < 4) {
      issues.push({
        code: 'DOCUMENT_TITLE',
        book: "Don't Make Me Think (Ch. 6)",
        selector: 'head > title',
        message: `Document title "${docTitle}" is empty or too short for tab/history wayfinding.`
      })
    }

    // 2. HTML lang <-> dir consistency (Every Layout + Arabic RTL)
    const htmlLang = (document.documentElement.lang || '').toLowerCase()
    const htmlDir = (document.documentElement.dir || getComputedStyle(document.body).direction)
      .toLowerCase()
      .trim()
    if (htmlLang.startsWith('ar') && htmlDir !== 'rtl') {
      issues.push({
        code: 'DIR_LANG_MISMATCH',
        book: 'Every Layout (RTL)',
        selector: 'html',
        message: `lang="${htmlLang}" requires dir="rtl" but found dir="${htmlDir}".`
      })
    } else if (htmlLang.startsWith('en') && htmlDir !== 'ltr') {
      issues.push({
        code: 'DIR_LANG_MISMATCH',
        book: 'Every Layout (RTL)',
        selector: 'html',
        message: `lang="${htmlLang}" requires dir="ltr" but found dir="${htmlDir}".`
      })
    }

    // 3. Horizontal document overflow (Every Layout Axiom)
    const scrollWidth = document.documentElement.scrollWidth
    const clientWidth = document.documentElement.clientWidth
    if (scrollWidth > clientWidth + 1) {
      issues.push({
        code: 'HORIZONTAL_OVERFLOW',
        book: 'Every Layout (Axioms)',
        selector: 'html',
        message: `Document overflows horizontally (${String(scrollWidth)}px > ${String(clientWidth)}px).`
      })
    }

    // 4. Landmark <main> count & single <h1> (Krug Ch. 6 + WCAG)
    const visibleMains = Array.from(document.querySelectorAll('main')).filter((el) => isVisible(el))
    if (visibleMains.length !== 1) {
      issues.push({
        code: 'LANDMARK_MAIN_COUNT',
        book: "Don't Make Me Think (Ch. 6)",
        selector: 'main',
        message: `Expected exactly 1 visible <main> landmark, found ${String(visibleMains.length)}.`
      })
    }

    const visibleH1s = Array.from(document.querySelectorAll('h1')).filter((el) => isVisible(el))
    if (visibleH1s.length !== 1) {
      issues.push({
        code: 'H1_COUNT',
        book: "Don't Make Me Think (Ch. 6) / Refactoring UI (Ch. 4)",
        selector: 'h1',
        message: `Expected exactly 1 visible <h1> heading, found ${String(visibleH1s.length)}.`
      })
    }

    // 5. Heading scale & hierarchy (Refactoring UI Ch. 4)
    const bodyFontSize = parseFloat(getComputedStyle(document.body).fontSize)
    const primaryH1 = visibleH1s[0]
    if (primaryH1) {
      const h1FontSize = parseFloat(getComputedStyle(primaryH1).fontSize)
      if (h1FontSize <= bodyFontSize + 1) {
        issues.push({
          code: 'HEADING_SCALE',
          book: 'Refactoring UI (Ch. 4)',
          selector: describeEl(primaryH1),
          message: `<h1> font-size (${h1FontSize.toFixed(1)}px) does not clearly exceed body size (${bodyFontSize.toFixed(1)}px).`
        })
      }
    }

    const headingRoot = visibleMains[0] ?? document.body
    const visibleHeadings = Array.from(
      headingRoot.querySelectorAll('h1, h2, h3, h4, h5, h6')
    ).filter((el) => isVisible(el) && (!hasModalOverlay || isInsideOverlay(el)))
    let prevLevel = 0
    for (const heading of visibleHeadings) {
      const level = Number(heading.tagName.slice(1))
      if (prevLevel > 0 && level > prevLevel + 1) {
        issues.push({
          code: 'HEADING_LEVEL_SKIP',
          book: 'Refactoring UI (Ch. 4) / WCAG',
          selector: describeEl(heading),
          message: `Heading level skipped from <h${String(prevLevel)}> to <h${String(level)}>.`
        })
      }
      prevLevel = level
    }

    // 6. Skip-to-main-content link (Krug Ch. 12 + WCAG)
    if (cfg.requireSkipLink) {
      const skipLinks = Array.from(document.querySelectorAll('a[href^="#"]')).filter((anchor) => {
        const href = anchor.getAttribute('href') ?? ''
        const targetId = href.slice(1)
        return targetId.length > 0 && Boolean(document.getElementById(targetId))
      })
      const targetsMain = skipLinks.some((anchor) => {
        const target = document.getElementById((anchor.getAttribute('href') ?? '').slice(1))
        return Boolean(
          target && (target.tagName.toLowerCase() === 'main' || target.closest('main'))
        )
      })
      if (!targetsMain) {
        issues.push({
          code: 'SKIP_LINK_MISSING',
          book: "Don't Make Me Think (Ch. 12)",
          selector: 'a[href^="#"]',
          message: 'Missing a working skip-to-main-content anchor targeting an existing <main> id.'
        })
      }
    }

    // 7. Active navigation wayfinding (Krug Ch. 6 Trunk Test)
    if (cfg.requireActiveNav) {
      const visibleNavs = Array.from(document.querySelectorAll('nav')).filter((nav) =>
        isVisible(nav)
      )
      if (visibleNavs.length > 0) {
        const hasCurrent = visibleNavs.some((nav) =>
          Array.from(nav.querySelectorAll('a[aria-current="page"]')).some((link) => isVisible(link))
        )
        if (!hasCurrent) {
          issues.push({
            code: 'ACTIVE_NAV_CURRENT',
            book: "Don't Make Me Think (Ch. 6)",
            selector: 'nav',
            message: 'Visible navigation contains no active link with aria-current="page".'
          })
        }
      }
    }

    // 8. Dead links & broken hash anchors (Krug Ch. 2 & 6)
    const links = Array.from(document.querySelectorAll('a')).filter(
      (el) => isVisible(el) && (!hasModalOverlay || isInsideOverlay(el))
    )
    for (const link of links) {
      const href = (link.getAttribute('href') ?? '').trim()
      if (href === '' || href === '#') {
        issues.push({
          code: 'DEAD_LINK',
          book: "Don't Make Me Think (Ch. 2)",
          selector: describeEl(link),
          message: `Link has dead href="${href}".`
        })
      } else if (href.startsWith('#') && !document.getElementById(href.slice(1))) {
        issues.push({
          code: 'DEAD_LINK',
          book: "Don't Make Me Think (Ch. 6)",
          selector: describeEl(link),
          message: `In-page anchor href="${href}" points to a nonexistent element id.`
        })
      }
    }

    // 9. Accessible labels on visible interactive controls (Norman Ch. 1–2)
    const resolveAccessibleName = (el: Element): string => {
      const ariaLabel = el.getAttribute('aria-label')?.trim()
      if (ariaLabel) {
        return ariaLabel
      }
      const labelledBy = el.getAttribute('aria-labelledby')?.trim()
      if (labelledBy) {
        const joined = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent.trim() ?? '')
          .join(' ')
          .trim()
        if (joined) {
          return joined
        }
      }
      if (el.id) {
        const label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`)
        const labelText = label?.textContent.trim()
        if (labelText) {
          return labelText
        }
      }
      const wrappingLabel = el.closest('label')
      if (wrappingLabel?.textContent.trim()) {
        return wrappingLabel.textContent.trim()
      }
      const title = el.getAttribute('title')?.trim()
      if (title) {
        return title
      }
      const text = el.textContent.replace(/\s+/g, ' ').trim()
      if (text) {
        return text
      }
      const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt')?.trim()
      return imgAlt ?? ''
    }

    const interactiveEls = Array.from(
      document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea')
    ).filter(
      (el) =>
        isVisible(el) &&
        !el.closest('[aria-hidden="true"]') &&
        (!hasModalOverlay || isInsideOverlay(el))
    )
    for (const control of interactiveEls) {
      if (resolveAccessibleName(control).length === 0) {
        issues.push({
          code: 'UNLABELED_CONTROL',
          book: 'The Design of Everyday Things (Ch. 1–2)',
          selector: describeEl(control),
          message: 'Interactive control has no accessible label or visible text.'
        })
      }
    }

    // 10. Global minimum font-size floor (Refactoring UI Ch. 4)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const checkedTextEls = new Set<Element>()
    let node = walker.nextNode()
    while (node) {
      const text = (node.textContent ?? '').trim()
      const parent = node.parentElement
      if (text.length > 0 && parent && !checkedTextEls.has(parent)) {
        checkedTextEls.add(parent)
        if (
          isVisible(parent) &&
          !parent.closest('[aria-hidden="true"]') &&
          (!hasModalOverlay || isInsideOverlay(parent))
        ) {
          const fontSize = parseFloat(getComputedStyle(parent).fontSize)
          if (fontSize < cfg.minFontSizePx - 0.1) {
            issues.push({
              code: 'FONT_FLOOR',
              book: 'Refactoring UI (Ch. 4)',
              selector: describeEl(parent),
              message: `Computed font-size ${fontSize.toFixed(1)}px is below ${String(cfg.minFontSizePx)}px floor.`
            })
          }
        }
      }
      node = walker.nextNode()
    }

    // 11. Input font-size floor (14px desktop / 16px mobile)
    const minInputPx = isMobileViewport
      ? cfg.minMobileInputFontSizePx
      : cfg.minDesktopInputFontSizePx
    const formFields = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), textarea, select'
      )
    ).filter(
      (el) =>
        isVisible(el) &&
        !el.closest('[aria-hidden="true"]') &&
        (!hasModalOverlay || isInsideOverlay(el))
    )
    for (const field of formFields) {
      const fontSize = parseFloat(getComputedStyle(field).fontSize)
      if (fontSize < minInputPx - 0.1) {
        issues.push({
          code: 'INPUT_FONT_FLOOR',
          book: 'Refactoring UI (Ch. 4)',
          selector: describeEl(field),
          message: `Input font-size ${fontSize.toFixed(1)}px is below ${String(minInputPx)}px minimum.`
        })
      }
    }

    // 12. Prose line measure (Refactoring UI Ch. 4 + Every Layout Rudiments)
    const paragraphs = Array.from(document.querySelectorAll('main p')).filter(
      (el) => isVisible(el) && (!hasModalOverlay || isInsideOverlay(el))
    )
    for (const paragraph of paragraphs) {
      const text = paragraph.textContent.replace(/\s+/g, ' ').trim()
      if (text.length < 90) {
        continue
      }
      const rect = paragraph.getBoundingClientRect()
      if (rect.width > cfg.maxProseWidthPx) {
        issues.push({
          code: 'PROSE_MEASURE_TOO_WIDE',
          book: 'Refactoring UI (Ch. 4) / Every Layout',
          selector: describeEl(paragraph),
          message: `Long prose paragraph (${String(text.length)} chars) spans ${String(Math.round(rect.width))}px (> ${String(cfg.maxProseWidthPx)}px readable measure).`
        })
      }
    }

    // 13. Single Primary CTA per action container (Refactoring UI Ch. 2)
    const actionContainers = Array.from(
      document.querySelectorAll(
        '[data-slot="sheet-footer"], [data-slot="drawer-footer"], [data-slot="dialog-footer"], [data-slot="alert-dialog-footer"], [data-slot="card-footer"], [data-slot="empty-content"], [data-slot="item-actions"]'
      )
    ).filter((el) => isVisible(el) && (!hasModalOverlay || isInsideOverlay(el)))
    for (const container of actionContainers) {
      const primaryButtons = Array.from(container.querySelectorAll('button, a[href]')).filter(
        (control) => {
          if (!isVisible(control)) {
            return false
          }
          const classes = control.getAttribute('class') ?? ''
          return /\bbg-primary\b/.test(classes) && !/\bbg-primary\//.test(classes)
        }
      )
      if (primaryButtons.length > 1) {
        issues.push({
          code: 'COMPETING_PRIMARY_CTAS',
          book: 'Refactoring UI (Ch. 2)',
          selector: describeEl(container),
          message: `Action container has ${String(primaryButtons.length)} competing primary CTAs; keep at most 1.`
        })
      }
    }

    // 14. Box-in-box nested borders guard (Refactoring UI Ch. 7)
    const isBorderedLayoutBox = (el: Element): boolean => {
      const tag = el.tagName.toLowerCase()
      if (
        tag === 'button' ||
        tag === 'a' ||
        tag === 'input' ||
        tag === 'select' ||
        tag === 'textarea' ||
        tag === 'table' ||
        tag === 'thead' ||
        tag === 'tbody' ||
        tag === 'tr' ||
        tag === 'th' ||
        tag === 'td' ||
        tag === 'hr'
      ) {
        return false
      }
      const slot = el.getAttribute('data-slot') ?? ''
      if (
        slot === 'badge' ||
        slot === 'button' ||
        slot === 'input-group' ||
        slot === 'tabs-list' ||
        slot === 'toggle-group' ||
        slot === 'toggle-group-item' ||
        slot === 'separator' ||
        slot === 'item-separator' ||
        slot === 'sidebar' ||
        slot === 'sheet-content' ||
        slot === 'drawer-popup'
      ) {
        return false
      }
      const style = getComputedStyle(el)
      const hasFullBoxBorder =
        parseFloat(style.borderTopWidth) >= 0.5 &&
        parseFloat(style.borderBottomWidth) >= 0.5 &&
        parseFloat(style.borderLeftWidth) >= 0.5 &&
        parseFloat(style.borderRightWidth) >= 0.5
      if (!hasFullBoxBorder) {
        return false
      }
      const borderColor = style.borderTopColor
      return borderColor !== 'rgba(0, 0, 0, 0)' && borderColor !== 'transparent'
    }

    const layoutContainers = Array.from(
      document.querySelectorAll('main div, main section, main article, main aside, main form')
    ).filter((el) => isVisible(el) && isBorderedLayoutBox(el))
    for (const box of layoutContainers) {
      let ancestorDepth = 0
      let current = box.parentElement
      while (current && current !== document.body) {
        if (isBorderedLayoutBox(current)) {
          ancestorDepth += 1
        }
        current = current.parentElement
      }
      if (ancestorDepth >= cfg.maxNestedBorders) {
        issues.push({
          code: 'NESTED_BORDERS',
          book: 'Refactoring UI (Ch. 7)',
          selector: describeEl(box),
          message: `Container has ${String(ancestorDepth + 1)} nested full borders; use spacing or background shading instead of box-in-box borders.`
        })
      }
    }

    // 15. Unintended vertical scrollbar inside horizontal tablists / toolbars
    const tablists = Array.from(document.querySelectorAll('[role="tablist"]')).filter((el) =>
      isVisible(el)
    )
    for (const tablist of tablists) {
      const style = getComputedStyle(tablist)
      const scrollableY = style.overflowY === 'auto' || style.overflowY === 'scroll'
      if (scrollableY && tablist.scrollHeight > tablist.clientHeight + 1) {
        issues.push({
          code: 'UNINTENDED_SCROLLBAR',
          book: 'Every Layout (Axioms)',
          selector: describeEl(tablist),
          message: `Horizontal tablist triggers a vertical scrollbar (scrollHeight=${String(tablist.scrollHeight)}px > clientHeight=${String(tablist.clientHeight)}px).`
        })
      }
    }

    return issues
  }, config)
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

export async function expectVisibleKeyboardFocus(page: Page, contextLabel: string): Promise<void> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  })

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

  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  })
}
