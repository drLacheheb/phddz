import type { UxUiAuditOptions, UxUiIssue } from '../ux-ui-audit'

export const describeEl = (el: Element): string => {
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

export const isVisible = (el: Element): boolean => {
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

export const isInsideOverlay = (el: Element): boolean =>
  Boolean(
    el.closest(
      '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-slot="sheet-content"], [data-slot="drawer-popup"]'
    )
  )

export function createContext(cfg: Required<UxUiAuditOptions>) {
  const issues: UxUiIssue[] = []
  const viewportWidth = window.innerWidth
  const isMobileViewport = viewportWidth < 640

  const activeOverlays = Array.from(
    document.querySelectorAll(
      '[role="dialog"], [role="alertdialog"], [data-slot="sheet-content"], [data-slot="drawer-popup"]'
    )
  ).filter((el) => isVisible(el))
  const hasModalOverlay = activeOverlays.length > 0

  return { cfg, issues, viewportWidth, isMobileViewport, hasModalOverlay }
}

export type Audit = ReturnType<typeof createContext>
