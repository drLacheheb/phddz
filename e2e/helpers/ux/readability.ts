import { type Audit, describeEl, isInsideOverlay, isVisible } from './context'

const resolveAccessibleName = (el: Element): string => {
  const label = explicitLabel(el)
  if (label) {
    return label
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

function explicitLabel(el: Element) {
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
  return null
}

export function checkLabels(audit: Audit) {
  const { issues, hasModalOverlay } = audit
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
}

export function checkFontFloor(audit: Audit) {
  // 10. Global minimum font-size floor (Refactoring UI Ch. 4)
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  const checkedTextEls = new Set<Element>()
  let node = walker.nextNode()
  while (node) {
    const text = (node.textContent ?? '').trim()
    const parent = node.parentElement
    if (text.length > 0 && parent && !checkedTextEls.has(parent)) {
      checkedTextEls.add(parent)
      checkText(audit, parent)
    }
    node = walker.nextNode()
  }
}

function checkText(audit: Audit, parent: Element) {
  const { cfg, issues, hasModalOverlay } = audit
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

export function checkInputSize(audit: Audit) {
  const { cfg, issues, isMobileViewport, hasModalOverlay } = audit
  // 11. Input font-size floor (14px desktop / 16px mobile)
  const minInputPx = isMobileViewport ? cfg.minMobileInputFontSizePx : cfg.minDesktopInputFontSizePx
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
}

export function checkProse(audit: Audit) {
  const { cfg, issues, hasModalOverlay } = audit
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
}
