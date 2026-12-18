import { type Audit, describeEl, hasHorizontalScrollAncestor, isVisibleElement } from './context'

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
    if (range.getClientRects().length > 1 && el.getBoundingClientRect().height > lineHeight * 2.2) {
      return true
    }
  }
  return false
}

// 7. Occlusion / Clickability Hit-Test (for in-viewport controls not scrolled past clip bounds)
const isPointWithinScrollClip = (el: Element, x: number, y: number): boolean => {
  let current = el.parentElement
  while (current && current !== document.documentElement) {
    const style = getComputedStyle(current)
    if (!insideClip(current, style, { x, y })) {
      return false
    }
    current = current.parentElement
  }
  return true
}

function insideClip(
  current: Element,
  style: CSSStyleDeclaration,
  { x, y }: { x: number; y: number }
) {
  const clips = ['auto', 'scroll', 'hidden']
  const clipsX = clips.includes(style.overflowX)
  const clipsY = clips.includes(style.overflowY)
  if (clipsY || clipsX) {
    const bounds = current.getBoundingClientRect()
    if (clipsY && (y < bounds.top + 1 || y > bounds.bottom - 1)) {
      return false
    }
    if (clipsX && (x < bounds.left + 1 || x > bounds.right - 1)) {
      return false
    }
  }
  return true
}

function insideViewport(rect: DOMRect, viewportWidth: number, viewportHeight: number) {
  const inViewport =
    rect.top >= 1 &&
    rect.bottom <= viewportHeight - 1 &&
    rect.left >= 1 &&
    rect.right <= viewportWidth - 1
  return inViewport
}

export function checkTargets(audit: Audit) {
  const { hasActiveOverlay, isInsideOverlayLayer } = audit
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
  for (const el of interactiveElements) {
    if (isInlineProseLink(el)) {
      continue
    }
    checkSize(audit, el)
    checkSingleLine(audit, el)
    checkGutter(audit, el)
  }
  checkHits(audit, interactiveElements)
}

function checkSize(audit: Audit, el: Element) {
  const { cfg, issues } = audit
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
}

function checkSingleLine(audit: Audit, el: Element) {
  const { cfg, issues } = audit
  const rect = el.getBoundingClientRect()
  const slot = el.getAttribute('data-slot')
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
}

function checkGutter(audit: Audit, el: Element) {
  const { cfg, issues, viewportWidth, isInsideOverlayLayer } = audit
  const rect = el.getBoundingClientRect()
  if (
    !hasHorizontalScrollAncestor(el) &&
    !isInsideOverlayLayer(el) &&
    (rect.left < cfg.minEdgeGutterPx - 1 || rect.right > viewportWidth - cfg.minEdgeGutterPx + 1)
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

function checkHits(audit: Audit, interactiveElements: Element[]) {
  const { viewportWidth, viewportHeight, headerEl, isScrolled } = audit
  for (const el of interactiveElements) {
    const rect = el.getBoundingClientRect()
    if (!insideViewport(rect, viewportWidth, viewportHeight)) {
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
    checkOcclusion(audit, { el, hit, cx, cy })
  }
}

function checkOcclusion(
  audit: Audit,
  point: { el: Element; hit: Element; cx: number; cy: number }
) {
  const { issues } = audit
  const { el, hit, cx, cy } = point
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
