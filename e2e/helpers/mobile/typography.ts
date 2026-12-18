import {
  type Audit,
  describeEl,
  hasHorizontalClipAncestor,
  hasHorizontalScrollAncestor,
  isVisibleElement
} from './context'

export function checkDocumentWidth(audit: Audit) {
  const { issues } = audit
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
}

export function checkViewportBleed(audit: Audit) {
  const { issues, viewportWidth } = audit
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
}

export function checkClipping(audit: Audit) {
  const { hasActiveOverlay, isInsideOverlayLayer } = audit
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
    checkOverflow(audit, el, style)
    checkRanges(audit, el)
  }
}

function checkOverflow(audit: Audit, el: Element, style: CSSStyleDeclaration) {
  const { issues } = audit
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
}

function overflows(text: DOMRect, box: DOMRect, viewportWidth: number) {
  return (
    text.width > 0 &&
    (text.right > box.right + 2 ||
      text.left < box.left - 2 ||
      text.right > viewportWidth + 1 ||
      text.left < -1)
  )
}

function checkRanges(audit: Audit, el: Element) {
  const { issues, viewportWidth } = audit
  // Direct text Range check on headings, buttons, and links
  const tag = el.tagName.toLowerCase()
  if (['h1', 'h2', 'h3', 'button', 'a'].includes(tag) && !hasHorizontalScrollAncestor(el)) {
    const elRect = el.getBoundingClientRect()
    const range = document.createRange()
    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType !== Node.TEXT_NODE || !(child.textContent ?? '').trim()) {
        continue
      }
      range.selectNodeContents(child)
      const textRect = range.getBoundingClientRect()
      if (overflows(textRect, elRect, viewportWidth)) {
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

export function checkTypography(audit: Audit) {
  const { hasActiveOverlay, isInsideOverlayLayer } = audit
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
        checkFontSize(audit, parent)
      }
    }
    textNode = walker.nextNode()
  }
}

function checkFontSize(audit: Audit, parent: Element) {
  const { cfg, issues } = audit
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

export function checkHeading(audit: Audit) {
  const { issues } = audit
  const bodyFontSize = parseFloat(getComputedStyle(document.body).fontSize)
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
}

export function checkInputs(audit: Audit) {
  const { cfg, issues, hasActiveOverlay, isInsideOverlayLayer } = audit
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
}
