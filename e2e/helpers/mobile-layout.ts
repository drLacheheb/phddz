import { expect, type Page } from '@playwright/test'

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

  return page.evaluate((cfg: Required<MobileLayoutAuditOptions>): MobileLayoutIssue[] => {
    const issues: MobileLayoutIssue[] = []
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const isRtl =
      document.documentElement.dir === 'rtl' || getComputedStyle(document.body).direction === 'rtl'

    const describeEl = (el: Element): string => {
      const tag = el.tagName.toLowerCase()
      const id = el.id ? `#${el.id}` : ''
      const role = el.getAttribute('role') ? `[role="${el.getAttribute('role') ?? ''}"]` : ''
      const aria = el.getAttribute('aria-label')
        ? `[aria-label="${(el.getAttribute('aria-label') ?? '').slice(0, 32)}"]`
        : ''
      const text = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 28)
      return `${tag}${id}${role}${aria}${text ? `("${text}")` : ''}`
    }

    const isVisuallyHidden = (el: Element, style: CSSStyleDeclaration): boolean => {
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity) === 0
      ) {
        return true
      }
      // Common sr-only and Base UI hidden proxy input pattern (1x1px offscreen/clipped box)
      if (
        style.getPropertyValue('clip') === 'rect(0px, 0px, 0px, 0px)' ||
        style.clipPath === 'inset(50%)'
      ) {
        return true
      }
      const rect = el.getBoundingClientRect()
      if (rect.width <= 1.5 && rect.height <= 1.5) {
        return true
      }
      return false
    }

    const isVisibleElement = (el: Element): boolean => {
      const style = getComputedStyle(el)
      if (isVisuallyHidden(el, style)) {
        return false
      }
      const rect = el.getBoundingClientRect()
      return rect.width > 0.5 && rect.height > 0.5
    }

    const hasHorizontalScrollAncestor = (el: Element): boolean => {
      let current = el.parentElement
      while (current && current !== document.documentElement) {
        const overflowX = getComputedStyle(current).overflowX
        if (overflowX === 'auto' || overflowX === 'scroll') {
          return true
        }
        current = current.parentElement
      }
      return false
    }

    const hasHorizontalClipAncestor = (el: Element): boolean => {
      let current = el.parentElement
      while (current && current !== document.documentElement) {
        const overflowX = getComputedStyle(current).overflowX
        if (
          overflowX === 'hidden' ||
          overflowX === 'clip' ||
          overflowX === 'auto' ||
          overflowX === 'scroll'
        ) {
          return true
        }
        current = current.parentElement
      }
      return false
    }

    const popupOverlaySelector =
      '[role="menu"], [role="listbox"], [data-slot="popover-content"], [data-slot="dropdown-menu-content"], [data-slot="tooltip-content"]'
    const modalOverlaySelector =
      '[role="dialog"], [data-slot="sheet-content"], [data-slot="drawer-popup"]'

    // A drawer behind a nested dialog stays mounted while its controls are inaccessible.
    const isActiveOverlay = (el: Element): boolean =>
      isVisibleElement(el) && !el.closest('[inert], [aria-hidden="true"]')

    const activePopups = Array.from(document.querySelectorAll(popupOverlaySelector)).filter(
      isActiveOverlay
    )
    const activeModals = Array.from(document.querySelectorAll(modalOverlaySelector)).filter(
      isActiveOverlay
    )
    const activeOverlays = activePopups.length > 0 ? activePopups : activeModals
    const hasActiveOverlay = activeOverlays.length > 0

    const isInsideOverlayLayer = (el: Element): boolean => {
      return activeOverlays.some((overlay) => overlay === el || overlay.contains(el))
    }

    // 1. Document horizontal overflow
    const docScrollWidth = document.documentElement.scrollWidth
    const docClientWidth = document.documentElement.clientWidth
    if (docScrollWidth > docClientWidth + 1) {
      issues.push({
        code: 'DOCUMENT_OVERFLOW',
        selector: 'html',
        message: `Document overflows horizontally (${String(docScrollWidth)}px > ${String(docClientWidth)}px).`,
        details: { scrollWidth: docScrollWidth, clientWidth: docClientWidth }
      })
    }

    // 2. Per-element viewport bleed (left < 0 or right > viewportWidth)
    const allElements = Array.from(document.querySelectorAll('body *'))
    const bleedSeen = new Set<string>()
    for (const el of allElements) {
      if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') {
        continue
      }
      if (!isVisibleElement(el)) {
        continue
      }
      if (hasHorizontalClipAncestor(el)) {
        continue
      }
      const rect = el.getBoundingClientRect()
      if (rect.right > viewportWidth + 1 || rect.left < -1) {
        const selector = describeEl(el)
        if (!bleedSeen.has(selector)) {
          bleedSeen.add(selector)
          issues.push({
            code: 'VIEWPORT_BLEED',
            selector,
            message: `Element bleeds outside ${String(viewportWidth)}px viewport (left=${String(Math.round(rect.left))}, right=${String(Math.round(rect.right))}).`,
            details: {
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              viewportWidth
            }
          })
        }
      }
    }

    // 3. Unintended text clipping / truncation
    const textElements = Array.from(
      document.querySelectorAll(
        'h1, h2, h3, h4, p, a, button, label, li, th, td, [role="tab"], [role="menuitem"], [role="option"]'
      )
    )
    for (const el of textElements) {
      if (!isVisibleElement(el)) {
        continue
      }
      if (hasActiveOverlay && !isInsideOverlayLayer(el)) {
        continue
      }
      const style = getComputedStyle(el)
      const isIntentionalEllipsis =
        style.textOverflow === 'ellipsis' || style.webkitLineClamp !== 'none'
      if (isIntentionalEllipsis) {
        continue
      }
      const isClippedX = style.overflowX === 'hidden' || style.overflowX === 'clip'
      const isClippedY = style.overflowY === 'hidden' || style.overflowY === 'clip'
      if (isClippedX && el.scrollWidth > el.clientWidth + 2) {
        issues.push({
          code: 'TEXT_CLIPPED',
          selector: describeEl(el),
          message: `Horizontal content clipped (${String(el.scrollWidth)}px > ${String(el.clientWidth)}px).`,
          details: { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
        })
      }
      if (isClippedY && el.scrollHeight > el.clientHeight + 2) {
        issues.push({
          code: 'TEXT_CLIPPED',
          selector: describeEl(el),
          message: `Vertical content clipped (${String(el.scrollHeight)}px > ${String(el.clientHeight)}px).`,
          details: { scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }
        })
      }

      // Direct text Range check on headings, buttons, and links
      const tag = el.tagName.toLowerCase()
      if (
        (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'button' || tag === 'a') &&
        !hasHorizontalScrollAncestor(el)
      ) {
        const elRect = el.getBoundingClientRect()
        const range = document.createRange()
        for (const child of Array.from(el.childNodes)) {
          if (child.nodeType !== Node.TEXT_NODE || !(child.textContent ?? '').trim()) {
            continue
          }
          range.selectNodeContents(child)
          const textRect = range.getBoundingClientRect()
          if (
            textRect.width > 0 &&
            (textRect.right > elRect.right + 2 ||
              textRect.left < elRect.left - 2 ||
              textRect.right > viewportWidth + 1 ||
              textRect.left < -1)
          ) {
            issues.push({
              code: 'TEXT_CLIPPED',
              selector: describeEl(el),
              message: `Text range overflows its box or viewport (text=[${String(Math.round(textRect.left))}..${String(Math.round(textRect.right))}], box=[${String(Math.round(elRect.left))}..${String(Math.round(elRect.right))}]).`
            })
            break
          }
        }
      }
    }

    // 4. Typography & Font-Size Guardrails
    const bodyFontSize = parseFloat(getComputedStyle(document.body).fontSize)
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    const checkedFontEls = new Set<Element>()
    let textNode = walker.nextNode()
    while (textNode) {
      const content = (textNode.textContent ?? '').trim()
      const parent = textNode.parentElement
      if (content.length > 0 && parent && !checkedFontEls.has(parent)) {
        checkedFontEls.add(parent)
        if (
          isVisibleElement(parent) &&
          !parent.closest('[aria-hidden="true"]') &&
          (!hasActiveOverlay || isInsideOverlayLayer(parent))
        ) {
          const style = getComputedStyle(parent)
          const fontSize = parseFloat(style.fontSize)
          if (fontSize < cfg.minFontSizePx - 0.1) {
            issues.push({
              code: 'FONT_TOO_SMALL',
              selector: describeEl(parent),
              message: `Computed font-size ${fontSize.toFixed(1)}px is below ${String(cfg.minFontSizePx)}px mobile minimum.`,
              details: { fontSize, minFontSizePx: cfg.minFontSizePx }
            })
          }
          if (
            parent.tagName.toLowerCase() === 'p' &&
            parent.closest('main') &&
            fontSize < cfg.minBodyFontSizePx - 0.1
          ) {
            issues.push({
              code: 'BODY_FONT_TOO_SMALL',
              selector: describeEl(parent),
              message: `Body paragraph font-size ${fontSize.toFixed(1)}px is below ${String(cfg.minBodyFontSizePx)}px mobile minimum.`,
              details: { fontSize, minBodyFontSizePx: cfg.minBodyFontSizePx }
            })
          }
        }
      }
      textNode = walker.nextNode()
    }

    // Heading scale & line-height check
    const h1 = document.querySelector('main h1')
    if (h1 && isVisibleElement(h1)) {
      const h1Style = getComputedStyle(h1)
      const h1FontSize = parseFloat(h1Style.fontSize)
      const h1LineHeight = parseFloat(h1Style.lineHeight)
      if (h1FontSize <= bodyFontSize) {
        issues.push({
          code: 'HEADING_SCALE',
          selector: describeEl(h1),
          message: `H1 font-size (${h1FontSize.toFixed(1)}px) must exceed body font-size (${bodyFontSize.toFixed(1)}px).`
        })
      }
      if (!Number.isNaN(h1LineHeight) && h1LineHeight < h1FontSize * 0.98) {
        issues.push({
          code: 'HEADING_SCALE',
          selector: describeEl(h1),
          message: `H1 line-height (${h1LineHeight.toFixed(1)}px) is tighter than font-size (${h1FontSize.toFixed(1)}px).`
        })
      }
    }

    // 5. iOS Safari 16px Input Auto-Zoom Guard
    const formFields = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, select'
      )
    )
    for (const field of formFields) {
      if (!isVisibleElement(field)) {
        continue
      }
      if (hasActiveOverlay && !isInsideOverlayLayer(field)) {
        continue
      }
      const fontSize = parseFloat(getComputedStyle(field).fontSize)
      if (fontSize < cfg.minInputFontSizePx - 0.1) {
        issues.push({
          code: 'INPUT_ZOOM_RISK',
          selector: describeEl(field),
          message: `Input font-size is ${fontSize.toFixed(1)}px (< ${String(cfg.minInputFontSizePx)}px triggers iOS Safari auto-zoom).`,
          details: { fontSize, minInputFontSizePx: cfg.minInputFontSizePx }
        })
      }
    }

    // 6. Touch Target Size & Edge Gutter Check
    const interactiveSelector =
      'a[href], button:not([disabled]), input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), [role="button"], [role="tab"], [role="menuitem"], [role="option"], [role="combobox"]'
    const interactiveElements = Array.from(document.querySelectorAll(interactiveSelector)).filter(
      (el) => {
        if (!isVisibleElement(el)) {
          return false
        }
        if (hasActiveOverlay && !isInsideOverlayLayer(el)) {
          return false
        }
        return true
      }
    )

    const isInlineProseLink = (el: Element): boolean => {
      if (el.tagName.toLowerCase() !== 'a') {
        return false
      }
      const parentP = el.closest('p')
      if (!parentP) {
        return false
      }
      return getComputedStyle(el).display === 'inline'
    }

    const isCompactControl = (el: Element): boolean => {
      if (el.getAttribute('data-slot') === 'badge') {
        return true
      }
      if (el.tagName.toLowerCase() === 'a' && !el.hasAttribute('data-slot')) {
        return true
      }
      return el.getAttribute('data-slot') === 'breadcrumb-link'
    }

    const isMultiLineElement = (el: Element): boolean => {
      if (el.querySelector('p, h2, h3, h4, textarea')) {
        return true
      }
      const style = getComputedStyle(el)
      const lineHeight = parseFloat(style.lineHeight)
      if (!Number.isNaN(lineHeight) && lineHeight > 0) {
        const range = document.createRange()
        range.selectNodeContents(el)
        if (
          range.getClientRects().length > 1 &&
          el.getBoundingClientRect().height > lineHeight * 2.2
        ) {
          return true
        }
      }
      return false
    }

    for (const el of interactiveElements) {
      if (isInlineProseLink(el)) {
        continue
      }
      const rect = el.getBoundingClientRect()
      const slot = el.getAttribute('data-slot')
      const minRequired = isCompactControl(el) ? cfg.minCompactTargetPx : cfg.minTouchTargetPx
      if (rect.width < minRequired - 0.5 || rect.height < minRequired - 0.5) {
        issues.push({
          code: 'TOUCH_TARGET_TOO_SMALL',
          selector: describeEl(el),
          message: `Touch target is ${String(Math.round(rect.width))}x${String(Math.round(rect.height))}px (minimum ${String(minRequired)}x${String(minRequired)}px).`,
          details: {
            width: Math.round(rect.width),
            height: Math.round(rect.height),
            minTouchTargetPx: minRequired
          }
        })
      }

      if (slot === 'badge' && rect.height > cfg.maxBadgeHeightPx + 0.5) {
        issues.push({
          code: 'CONTROL_OVERSIZED',
          selector: describeEl(el),
          message: `Clickable badge height ${String(Math.round(rect.height))}px exceeds ${String(cfg.maxBadgeHeightPx)}px mobile maximum.`,
          details: { height: Math.round(rect.height), maxBadgeHeightPx: cfg.maxBadgeHeightPx }
        })
      }

      const isSingleLineUiControl =
        slot === 'button' ||
        slot === 'select-trigger' ||
        slot === 'toggle' ||
        (slot === 'input' && el.tagName.toLowerCase() === 'input')
      if (
        isSingleLineUiControl &&
        !isMultiLineElement(el) &&
        rect.height > cfg.maxSingleLineControlHeightPx + 0.5
      ) {
        issues.push({
          code: 'CONTROL_OVERSIZED',
          selector: describeEl(el),
          message: `Single-line control height ${String(Math.round(rect.height))}px exceeds ${String(cfg.maxSingleLineControlHeightPx)}px mobile scaling cap.`,
          details: {
            height: Math.round(rect.height),
            maxSingleLineControlHeightPx: cfg.maxSingleLineControlHeightPx
          }
        })
      }

      if (
        !hasHorizontalScrollAncestor(el) &&
        !isInsideOverlayLayer(el) &&
        (rect.left < cfg.minEdgeGutterPx - 1 ||
          rect.right > viewportWidth - cfg.minEdgeGutterPx + 1)
      ) {
        issues.push({
          code: 'EDGE_GUTTER',
          selector: describeEl(el),
          message: `Interactive control crowds screen edge (left=${String(Math.round(rect.left))}, right=${String(Math.round(rect.right))}, viewport=${String(viewportWidth)}).`,
          details: {
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            viewportWidth
          }
        })
      }
    }

    // 7. Occlusion / Clickability Hit-Test (for in-viewport controls not scrolled past clip bounds)
    const isPointWithinScrollClip = (el: Element, x: number, y: number): boolean => {
      let current = el.parentElement
      while (current && current !== document.documentElement) {
        const style = getComputedStyle(current)
        const clipsY =
          style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'hidden'
        const clipsX =
          style.overflowX === 'auto' || style.overflowX === 'scroll' || style.overflowX === 'hidden'
        if (clipsY || clipsX) {
          const bounds = current.getBoundingClientRect()
          if (clipsY && (y < bounds.top + 1 || y > bounds.bottom - 1)) {
            return false
          }
          if (clipsX && (x < bounds.left + 1 || x > bounds.right - 1)) {
            return false
          }
        }
        current = current.parentElement
      }
      return true
    }

    const headerEl =
      Array.from(document.querySelectorAll('header')).find(
        (el) => !el.closest('main, article, section, aside, nav')
      ) ?? null
    const isScrolled = window.scrollY > 2

    for (const el of interactiveElements) {
      const rect = el.getBoundingClientRect()
      const inViewport =
        rect.top >= 1 &&
        rect.bottom <= viewportHeight - 1 &&
        rect.left >= 1 &&
        rect.right <= viewportWidth - 1
      if (!inViewport) {
        continue
      }
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      if (!isPointWithinScrollClip(el, cx, cy)) {
        continue
      }
      const hit = document.elementFromPoint(cx, cy)
      if (!hit) {
        continue
      }
      if (isScrolled && headerEl && !headerEl.contains(el) && headerEl.contains(hit)) {
        continue
      }
      const covered =
        hit !== el && !el.contains(hit) && !hit.contains(el) && !hit.closest('label')?.contains(el)
      if (covered) {
        issues.push({
          code: 'OCCLUDED_CONTROL',
          selector: describeEl(el),
          message: `Control center (${String(Math.round(cx))}, ${String(Math.round(cy))}) is occluded by ${describeEl(hit)}.`
        })
      }
    }

    // 8. Pairwise Overlap Detection (within active layer)
    const overlapCandidates = Array.from(
      document.querySelectorAll(
        'header a, header button, main h1, main h2, main h3, main p, main a[href], main button, main input:not([type="hidden"]), main select, main iframe, [role="dialog"] a, [role="dialog"] button, [role="menu"] [role="menuitem"]'
      )
    ).filter((el) => {
      if (!isVisibleElement(el)) {
        return false
      }
      if (hasActiveOverlay && !isInsideOverlayLayer(el)) {
        return false
      }
      return true
    })

    for (let i = 0; i < overlapCandidates.length; i += 1) {
      const a = overlapCandidates[i]
      if (!a) {
        continue
      }
      const rectA = a.getBoundingClientRect()
      for (let j = i + 1; j < overlapCandidates.length; j += 1) {
        const b = overlapCandidates[j]
        if (!b) {
          continue
        }
        if (a.contains(b) || b.contains(a)) {
          continue
        }
        // Sticky header legitimately overlaps scrolled main content once the user scrolls down
        const aInHeader = Boolean(headerEl?.contains(a))
        const bInHeader = Boolean(headerEl?.contains(b))
        if (isScrolled && aInHeader !== bInHeader) {
          continue
        }
        const rectB = b.getBoundingClientRect()
        const overlapX = Math.min(rectA.right, rectB.right) - Math.max(rectA.left, rectB.left)
        const overlapY = Math.min(rectA.bottom, rectB.bottom) - Math.max(rectA.top, rectB.top)
        if (overlapX > 2 && overlapY > 2) {
          issues.push({
            code: 'ELEMENT_OVERLAP',
            selector: `${describeEl(a)} <-> ${describeEl(b)}`,
            message: `Elements overlap by ${String(Math.round(overlapX))}x${String(Math.round(overlapY))}px.`
          })
        }
      }
    }

    // 9. Sticky Header Sanity & Header/Main Separation
    if (headerEl && isVisibleElement(headerEl) && !hasActiveOverlay) {
      const headerRect = headerEl.getBoundingClientRect()
      if (headerRect.height > cfg.maxHeaderHeightPx) {
        issues.push({
          code: 'HEADER_CHROME',
          selector: 'header',
          message: `Mobile header height ${String(Math.round(headerRect.height))}px exceeds ${String(cfg.maxHeaderHeightPx)}px single-row limit.`,
          details: {
            height: Math.round(headerRect.height),
            maxHeaderHeightPx: cfg.maxHeaderHeightPx
          }
        })
      }

      const headerControls = Array.from(headerEl.querySelectorAll('a[href], button')).filter((el) =>
        isVisibleElement(el)
      )
      for (const ctrl of headerControls) {
        const rect = ctrl.getBoundingClientRect()
        if (
          rect.top < headerRect.top - 1 ||
          rect.bottom > headerRect.bottom + 1 ||
          rect.left < headerRect.left - 1 ||
          rect.right > headerRect.right + 1
        ) {
          issues.push({
            code: 'HEADER_CHROME',
            selector: describeEl(ctrl),
            message: `Header control spills outside header bounds (ctrl=[${String(Math.round(rect.left))}..${String(Math.round(rect.right))}, ${String(Math.round(rect.top))}..${String(Math.round(rect.bottom))}], header=[${String(Math.round(headerRect.left))}..${String(Math.round(headerRect.right))}, ${String(Math.round(headerRect.top))}..${String(Math.round(headerRect.bottom))}]).`
          })
        }
      }

      if (!cfg.allowScrolled && !isScrolled) {
        const mainHeading = document.querySelector('main h1')
        if (mainHeading && isVisibleElement(mainHeading)) {
          const h1Rect = mainHeading.getBoundingClientRect()
          if (h1Rect.top < headerRect.bottom - 1) {
            issues.push({
              code: 'HEADER_OVERLAPS_MAIN',
              selector: describeEl(mainHeading),
              message: `Main heading top (${String(Math.round(h1Rect.top))}px) is behind sticky header bottom (${String(Math.round(headerRect.bottom))}px).`
            })
          }
        }
      }

      // RTL header mirroring check: brand link should be on the right in RTL, left in LTR
      const brandLink = headerEl.querySelector('a[href="/"]')
      if (brandLink && isVisibleElement(brandLink)) {
        const brandRect = brandLink.getBoundingClientRect()
        const brandCenter = brandRect.left + brandRect.width / 2
        if (isRtl && brandCenter < viewportWidth / 2) {
          issues.push({
            code: 'RTL_MIRRORING',
            selector: describeEl(brandLink),
            message: `Expected brand link on right side in Arabic RTL, got center x=${String(Math.round(brandCenter))}px in ${String(viewportWidth)}px viewport.`
          })
        }
        if (!isRtl && brandCenter > viewportWidth / 2) {
          issues.push({
            code: 'RTL_MIRRORING',
            selector: describeEl(brandLink),
            message: `Expected brand link on left side in English LTR, got center x=${String(Math.round(brandCenter))}px in ${String(viewportWidth)}px viewport.`
          })
        }
      }
    }

    // 10. Stacked List / Card Alignment Consistency
    const lists = Array.from(document.querySelectorAll('main ul[aria-label], main [role="list"]'))
    for (const list of lists) {
      if (!isVisibleElement(list)) {
        continue
      }
      const items = Array.from(list.children).filter((child) => isVisibleElement(child))
      if (items.length < 2) {
        continue
      }
      const rects = items.map((item) => item.getBoundingClientRect())
      const first = rects[0]
      const second = rects[1]
      if (!first || !second) {
        continue
      }
      // Only enforce column edge alignment when items are vertically stacked (single-column mobile)
      const isStackedColumn = second.top >= first.bottom - 1
      if (isStackedColumn) {
        for (let idx = 1; idx < rects.length; idx += 1) {
          const current = rects[idx]
          if (!current) {
            continue
          }
          if (
            Math.abs(current.left - first.left) > 2 ||
            Math.abs(current.right - first.right) > 2
          ) {
            issues.push({
              code: 'CARD_ALIGNMENT',
              selector: describeEl(items[idx] ?? list),
              message: `Stacked list item #${String(idx + 1)} edges [${String(Math.round(current.left))}..${String(Math.round(current.right))}] misaligned with first item [${String(Math.round(first.left))}..${String(Math.round(first.right))}].`
            })
          }
        }
      }
    }

    // 11. Mobile Form/Detail Drawers must be full-width bottom sheets (never cramped side strips)
    const mobileFormDrawers = Array.from(
      document.querySelectorAll(
        '[data-slot="sheet-content"]:not([data-sidebar="sidebar"]):not([data-nav-drawer="true"]), [data-slot="drawer-popup"]'
      )
    ).filter((el) => isVisibleElement(el))

    for (const drawer of mobileFormDrawers) {
      const side = drawer.getAttribute('data-side')
      const rect = drawer.getBoundingClientRect()
      if (side !== 'bottom') {
        issues.push({
          code: 'CRAMPED_MOBILE_DRAWER',
          selector: describeEl(drawer),
          message: `Form/detail drawer opened on side="${side ?? 'unknown'}" on a ${String(viewportWidth)}px mobile viewport; use a full-width bottom drawer on mobile.`
        })
      }
      if (rect.width < viewportWidth - 2) {
        issues.push({
          code: 'CRAMPED_MOBILE_DRAWER',
          selector: describeEl(drawer),
          message: `Mobile drawer width is ${String(Math.round(rect.width))}px (< ${String(viewportWidth)}px viewport width); form drawers must use full width on mobile.`,
          details: { width: Math.round(rect.width), viewportWidth }
        })
      }
      if (Math.abs(rect.bottom - viewportHeight) > 4 || rect.top < -1) {
        issues.push({
          code: 'CRAMPED_MOBILE_DRAWER',
          selector: describeEl(drawer),
          message: `Mobile bottom drawer bounds [${String(Math.round(rect.top))}..${String(Math.round(rect.bottom))}] are not anchored flush to viewport bottom (${String(viewportHeight)}px).`
        })
      }
    }

    // 12. Archive Filter Chrome Budget & Above-the-Fold Content Check
    if (!hasActiveOverlay && !cfg.allowScrolled && window.scrollY <= 2) {
      const filterSections = Array.from(
        document.querySelectorAll('main section[aria-label]')
      ).filter(
        (section) =>
          isVisibleElement(section) &&
          Boolean(section.querySelector('input[type="search"]')) &&
          !section.querySelector('h1')
      )
      const primaryList = document.querySelector(
        'main [role="list"], main ul[aria-label], main table'
      )
      if (filterSections.length > 0 && primaryList && isVisibleElement(primaryList)) {
        const filterSection = filterSections[0]
        if (filterSection) {
          const filterRect = filterSection.getBoundingClientRect()
          if (filterRect.height > cfg.maxFilterSectionHeightPx + 1) {
            issues.push({
              code: 'CHROME_BUDGET_EXCEEDED',
              selector: describeEl(filterSection),
              message: `Mobile filter toolbar height ${String(Math.round(filterRect.height))}px exceeds ${String(cfg.maxFilterSectionHeightPx)}px budget; collapse secondary filters into a drawer.`,
              details: {
                height: Math.round(filterRect.height),
                maxFilterSectionHeightPx: cfg.maxFilterSectionHeightPx
              }
            })
          }
        }
        const listRect = primaryList.getBoundingClientRect()
        const maxTopPx = Math.round(viewportHeight * cfg.maxFirstListItemTopRatio)
        if (listRect.top > maxTopPx) {
          issues.push({
            code: 'CHROME_BUDGET_EXCEEDED',
            selector: describeEl(primaryList),
            message: `Primary list starts at y=${String(Math.round(listRect.top))}px (> ${String(maxTopPx)}px above-the-fold threshold on ${String(viewportHeight)}px mobile screen).`,
            details: { top: Math.round(listRect.top), maxTopPx, viewportHeight }
          })
        }
      }
    }

    return issues
  }, config)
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
