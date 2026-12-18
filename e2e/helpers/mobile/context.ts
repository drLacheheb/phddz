import type { MobileLayoutAuditOptions, MobileLayoutIssue } from '../mobile-layout'

export const describeEl = (el: Element): string => {
  const tag = el.tagName.toLowerCase()
  const id = el.id ? `#${el.id}` : ''
  const role = el.getAttribute('role') ? `[role="${el.getAttribute('role') ?? ''}"]` : ''
  const aria = el.getAttribute('aria-label')
    ? `[aria-label="${(el.getAttribute('aria-label') ?? '').slice(0, 32)}"]`
    : ''
  const text = el.textContent.replace(/\s+/g, ' ').trim().slice(0, 28)
  return `${tag}${id}${role}${aria}${text ? `("${text}")` : ''}`
}

export const isVisuallyHidden = (el: Element, style: CSSStyleDeclaration): boolean => {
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

export const isVisibleElement = (el: Element): boolean => {
  const style = getComputedStyle(el)
  if (isVisuallyHidden(el, style)) {
    return false
  }
  const rect = el.getBoundingClientRect()
  return rect.width > 0.5 && rect.height > 0.5
}

export const hasHorizontalScrollAncestor = (el: Element): boolean => {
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

export const hasHorizontalClipAncestor = (el: Element): boolean => {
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

export function createContext(cfg: Required<MobileLayoutAuditOptions>) {
  const issues: MobileLayoutIssue[] = []
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const isRtl =
    document.documentElement.dir === 'rtl' || getComputedStyle(document.body).direction === 'rtl'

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

  const headerEl =
    Array.from(document.querySelectorAll('header')).find(
      (el) => !el.closest('main, article, section, aside, nav')
    ) ?? null
  const isScrolled = window.scrollY > 2

  return {
    cfg,
    issues,
    viewportWidth,
    viewportHeight,
    isRtl,
    headerEl,
    isScrolled,
    hasActiveOverlay,
    isInsideOverlayLayer
  }
}

export type Audit = ReturnType<typeof createContext>
