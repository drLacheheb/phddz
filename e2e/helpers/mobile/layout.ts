import { type Audit, describeEl, isVisibleElement } from './context'

export function checkOverlap(audit: Audit) {
  const { hasActiveOverlay, isInsideOverlayLayer } = audit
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

  for (const [index, a] of overlapCandidates.entries()) {
    for (const b of overlapCandidates.slice(index + 1)) {
      checkPair(audit, a, b)
    }
  }
}

function checkPair(audit: Audit, a: Element, b: Element) {
  const { issues, headerEl, isScrolled } = audit
  const rectA = a.getBoundingClientRect()
  if (a.contains(b) || b.contains(a)) {
    return
  }
  // Sticky header legitimately overlaps scrolled main content once the user scrolls down
  const aInHeader = Boolean(headerEl?.contains(a))
  const bInHeader = Boolean(headerEl?.contains(b))
  if (isScrolled && aInHeader !== bInHeader) {
    return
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

export function checkHeader(audit: Audit) {
  const { cfg, issues, headerEl, hasActiveOverlay } = audit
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
    checkBounds(audit, headerEl, headerRect)
    checkSeparation(audit, headerRect)
    checkBrand(audit, headerEl)
  }
}

function checkBounds(audit: Audit, headerEl: Element, headerRect: DOMRect) {
  const { issues } = audit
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
}

function checkSeparation(audit: Audit, headerRect: DOMRect) {
  const { cfg, issues, isScrolled } = audit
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
}

function checkBrand(audit: Audit, headerEl: Element) {
  const { issues, viewportWidth, isRtl } = audit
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

export function checkLists(audit: Audit) {
  const { issues } = audit
  // 10. Stacked List / Card Alignment Consistency
  const lists = Array.from(document.querySelectorAll('main ul[aria-label], main [role="list"]'))
  for (const list of lists) {
    if (!isVisibleElement(list)) {
      continue
    }
    const items = Array.from(list.children).filter((child) => isVisibleElement(child))
    const rects = items.map((item) => item.getBoundingClientRect())
    const first = rects[0]
    const second = rects[1]
    if (!first || !second) {
      continue
    }
    // Only enforce column edge alignment when items are vertically stacked (single-column mobile)
    const isStackedColumn = second.top >= first.bottom - 1
    if (!isStackedColumn) {
      continue
    }
    for (const [idx, current] of rects.entries()) {
      if (Math.abs(current.left - first.left) > 2 || Math.abs(current.right - first.right) > 2) {
        issues.push({
          code: 'CARD_ALIGNMENT',
          selector: describeEl(items[idx] ?? list),
          message: `Stacked list item #${String(idx + 1)} edges [${String(Math.round(current.left))}..${String(Math.round(current.right))}] misaligned with first item [${String(Math.round(first.left))}..${String(Math.round(first.right))}].`
        })
      }
    }
  }
}

export function checkDrawers(audit: Audit) {
  const { issues, viewportWidth, viewportHeight } = audit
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
}

export function checkArchive(audit: Audit) {
  const { cfg, issues, viewportHeight, hasActiveOverlay } = audit
  if (hasActiveOverlay || cfg.allowScrolled || window.scrollY > 2) {
    return
  }
  const filterSections = Array.from(document.querySelectorAll('main section[aria-label]')).filter(
    (section) =>
      isVisibleElement(section) &&
      Boolean(section.querySelector('input[type="search"]')) &&
      !section.querySelector('h1')
  )
  const primaryList = document.querySelector('main [role="list"], main ul[aria-label], main table')
  const filterSection = filterSections[0]
  if (!filterSection || !primaryList || !isVisibleElement(primaryList)) {
    return
  }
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
