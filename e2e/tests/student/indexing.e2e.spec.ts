import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { tanstack } from '../../fixtures/runtime'
import { test } from '../../fixtures/test'
import { expectSsrHtmlContains } from '../../helpers/seo'

// TanStack serializes the request time for router and query freshness on each render.
function stableHtml(html: string) {
  return tanstack
    ? html.replace(/\b(u|dehydratedAt|dataUpdatedAt):\d{13}\b/g, '$1:timestamp')
    : html
}

test('serves discovery and archive markup without JavaScript', async ({
  page,
  archive: _archive
}) => {
  // 1. Verify raw SSR HTML (no JavaScript) includes headings, real exam metadata, and JSON-LD
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/`, [
    '<h1',
    'Clean Algerian PhD Exams &amp; Course Packs.',
    'SearchAction',
    'CollectionPage'
  ])
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/exams`, [
    '<h1',
    'PhD Exams',
    'Artificial Intelligence',
    'application/ld+json',
    'CollectionPage'
  ])
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/courses`, [
    '<h1',
    'Course Packs',
    'Compilation',
    'application/ld+json',
    'CollectionPage'
  ])
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/materials`, [
    '<h1',
    'Materials',
    'Machine Learning',
    'application/ld+json',
    'CollectionPage'
  ])
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}/materials/machine-learning`, [
    '<h1',
    'Machine Learning',
    'Artificial Intelligence',
    'USTHB',
    'S7',
    '2024/2025 · FR · LMD',
    'CollectionPage',
    'BreadcrumbList'
  ])
})

test('serves localized metadata, social images and PDF indexing headers', async ({
  page,
  archive: seeded
}) => {
  const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`

  const compilationPath = `/courses/usthb-compilation-s5-2024-2025-${seeded.compilationPack.id}`

  await expectSsrHtmlContains(page.request, `${STUDENT_URL}${coeff3Path}`, [
    '<h1',
    'Artificial Intelligence',
    'Machine Learning',
    'LearningResource',
    'BreadcrumbList'
  ])
  await expectSsrHtmlContains(page.request, `${STUDENT_URL}${compilationPath}`, [
    '<h1',
    'Compilation',
    'TD 02: LL(1) Parsing',
    'LearningResource',
    'BreadcrumbList'
  ])

  // 1b. Verify Arabic SSR HTML responds with localized title, description, og:locale, og:image, and Vary: Cookie
  await expectSsrHtmlContains(
    page.request,
    { url: `${STUDENT_URL}/`, headers: { Cookie: 'phddz-lang=ar' } },
    [
      'lang="ar"',
      'dir="rtl"',
      'أرشيف امتحانات الدكتوراه وحزم الدروس | PhDDZ',
      'property="og:locale" content="ar_DZ"',
      '/og-image-ar.png'
    ]
  )

  // 1c. Verify social image, favicons, manifest, and PDF X-Robots-Tag header
  for (const assetPath of [
    '/og-image.png',
    '/og-image-ar.png',
    '/favicon.ico',
    '/favicon-48x48.png',
    '/apple-touch-icon.png',
    '/site.webmanifest'
  ]) {
    const assetRes = await page.request.get(`${STUDENT_URL}${assetPath}`)
    expect(assetRes.status(), `Expected 200 for ${assetPath}`).toBe(200)
  }

  const pdfHeadersRes = await page.request.get(
    `${STUDENT_URL}/files/exams/${seeded.aiCoeff3.id}/${seeded.aiCoeff3.downloadFilename}`
  )
  expect(pdfHeadersRes.status()).toBe(200)
  expect(pdfHeadersRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
  expect(pdfHeadersRes.headers().link).toBe(`<${STUDENT_URL}${coeff3Path}>; rel="canonical"`)
})

test('lists public resources in the sitemap and excludes private routes in robots', async ({
  page,
  archive: seeded
}) => {
  const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`
  const coeff1Path = `/exams/usthb-artificial-intelligence-2025-coeff-1-${seeded.aiCoeff1.id}`
  const compilationPath = `/courses/usthb-compilation-s5-2024-2025-${seeded.compilationPack.id}`

  // 6. Verify robots.txt blocks /api/, sets Cache-Control, and links sitemap.xml
  const robotsRes = await page.request.get(`${STUDENT_URL}/robots.txt`)
  expect(robotsRes.status()).toBe(200)
  expect(robotsRes.headers()['content-type']).toContain('text/plain')
  expect(robotsRes.headers()['cache-control']).toContain('max-age=')
  const robotsText = await robotsRes.text()
  expect(robotsText).toContain('Allow: /')
  expect(robotsText).toContain('Disallow: /api/')
  expect(robotsText).toContain(`Sitemap: ${STUDENT_URL}/sitemap.xml`)

  // 7. Verify sitemap.xml lists /exams and published exams with <lastmod> and Cache-Control
  const sitemapRes = await page.request.get(`${STUDENT_URL}/sitemap.xml`)
  expect(sitemapRes.status()).toBe(200)
  expect(sitemapRes.headers()['content-type']).toContain('application/xml')
  expect(sitemapRes.headers()['cache-control']).toContain('max-age=')
  const sitemapXml = await sitemapRes.text()
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/exams</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/courses</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/materials</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/contribute</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}${coeff3Path}</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}${coeff1Path}</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}${compilationPath}</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/materials/machine-learning</loc>`)
  expect(sitemapXml).toContain(`<loc>${STUDENT_URL}/materials/compilation</loc>`)
  expect(sitemapXml).not.toContain(seeded.emptyPack.id)
  expect(sitemapXml).not.toContain('hidden-empty-material')
  expect(sitemapXml).toContain('<lastmod>')
})

test('negotiates Brotli and gzip on SSR HTML, JSON, sitemap, and static assets while keeping PDFs raw', async ({
  archive: seeded
}) => {
  const fetchHome = (encoding: string) =>
    fetch(STUDENT_URL, { headers: { Cookie: 'phddz-lang=ar', 'Accept-Encoding': encoding } })
  const plainHome = await fetchHome('identity')
  expect(plainHome.headers.get('content-encoding')).toBeNull()
  expect(plainHome.headers.get('vary')).toMatch(/accept-encoding/i)
  const plainHtml = await plainHome.text()
  expect(plainHtml).toContain('lang="ar"')

  for (const encoding of ['gzip', 'br'] as const) {
    const encodedHome = await fetchHome(encoding)
    expect(encodedHome.headers.get('content-encoding')).toBe(encoding)
    expect(encodedHome.headers.get('content-length')).toBeNull()
    expect(encodedHome.headers.get('vary')).toMatch(/cookie/i)
    expect(encodedHome.headers.get('vary')).toMatch(/accept-encoding/i)
    expect(stableHtml(await encodedHome.text())).toBe(stableHtml(plainHtml))
  }

  const cssPath = /\/(?:_astro|assets)\/[\w.-]+\.css/.exec(plainHtml)?.[0]
  expect(cssPath).toBeTruthy()
  const cssBr = await fetch(`${STUDENT_URL}${String(cssPath)}`, {
    headers: { 'Accept-Encoding': 'gzip, br' }
  })
  expect(cssBr.status).toBe(200)
  expect(cssBr.headers.get('content-encoding')).toBe('br')
  expect(cssBr.headers.get('cache-control')).toContain('immutable')

  const sitemapRes = await fetch(`${STUDENT_URL}/sitemap.xml`, {
    headers: { 'Accept-Encoding': 'br, gzip' }
  })
  expect(sitemapRes.headers.get('content-encoding')).toBe('br')
  expect(await sitemapRes.text()).toContain('sitemap/0.9')

  const apiRes = await fetch(`${STUDENT_URL}/api/exams`, {
    headers: { 'Accept-Encoding': 'gzip' }
  })
  expect(apiRes.headers.get('content-encoding')).toBe('gzip')
  expect(apiRes.headers.get('content-type')).toContain('application/json')
  const apiJson = (await apiRes.json()) as { items: unknown[] }
  expect(apiJson.items.length).toBeGreaterThan(0)

  const pdfRes = await fetch(`${STUDENT_URL}/api/exams/${seeded.aiCoeff3.id}/file`, {
    headers: { 'Accept-Encoding': 'br, gzip' }
  })
  expect(pdfRes.status).toBe(200)
  expect(pdfRes.headers.get('content-encoding')).toBeNull()
  expect(Number(pdfRes.headers.get('content-length'))).toBeGreaterThan(0)
})
