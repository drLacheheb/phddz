import { type Audit, describeEl, isInsideOverlay, isVisible } from './context'

export function checkTitleAndLanguage(audit: Audit) {
  const { issues } = audit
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
}

export function checkDocumentWidth(audit: Audit) {
  const { issues } = audit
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
}

export function checkLandmarks(audit: Audit) {
  const { issues } = audit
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

  checkHeadings(audit, visibleMains[0] ?? document.body, visibleH1s[0])
}

function checkHeadings(audit: Audit, headingRoot: Element, primaryH1?: Element) {
  const { issues, hasModalOverlay } = audit
  // 5. Heading scale & hierarchy (Refactoring UI Ch. 4)
  const bodyFontSize = parseFloat(getComputedStyle(document.body).fontSize)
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

  const visibleHeadings = Array.from(headingRoot.querySelectorAll('h1, h2, h3, h4, h5, h6')).filter(
    (el) => isVisible(el) && (!hasModalOverlay || isInsideOverlay(el))
  )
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
}

export function checkSkipLink(audit: Audit) {
  const { cfg, issues } = audit
  // 6. Skip-to-main-content link (Krug Ch. 12 + WCAG)
  if (cfg.requireSkipLink) {
    const skipLinks = Array.from(document.querySelectorAll('a[href^="#"]')).filter((anchor) => {
      const href = anchor.getAttribute('href') ?? ''
      const targetId = href.slice(1)
      return targetId.length > 0 && Boolean(document.getElementById(targetId))
    })
    const targetsMain = skipLinks.some((anchor) => {
      const target = document.getElementById((anchor.getAttribute('href') ?? '').slice(1))
      return Boolean(target && (target.tagName.toLowerCase() === 'main' || target.closest('main')))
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
}

export function checkNavigation(audit: Audit) {
  const { cfg, issues } = audit
  // 7. Active navigation wayfinding (Krug Ch. 6 Trunk Test)
  if (cfg.requireActiveNav) {
    const visibleNavs = Array.from(document.querySelectorAll('nav')).filter((nav) => isVisible(nav))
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
}

export function checkLinks(audit: Audit) {
  const { issues, hasModalOverlay } = audit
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
}
