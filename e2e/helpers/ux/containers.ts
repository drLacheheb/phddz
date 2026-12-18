import { type Audit, describeEl, isInsideOverlay, isVisible } from './context'

// 14. Box-in-box nested borders guard (Refactoring UI Ch. 7)
const ignoredTags = new Set([
  'button',
  'a',
  'input',
  'select',
  'textarea',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'hr'
])
const ignoredSlots = new Set([
  'badge',
  'button',
  'input-group',
  'tabs-list',
  'toggle-group',
  'toggle-group-item',
  'separator',
  'item-separator',
  'sidebar',
  'sheet-content',
  'drawer-popup'
])
const isBorderedLayoutBox = (el: Element): boolean => {
  if (
    ignoredTags.has(el.tagName.toLowerCase()) ||
    ignoredSlots.has(el.getAttribute('data-slot') ?? '')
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

export function checkActions(audit: Audit) {
  const { issues, hasModalOverlay } = audit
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
}

export function checkBorders(audit: Audit) {
  const { cfg, issues } = audit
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
}

export function checkTablists(audit: Audit) {
  const { issues } = audit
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
}
