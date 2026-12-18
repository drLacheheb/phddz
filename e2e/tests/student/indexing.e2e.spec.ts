import { expect } from '@playwright/test'

import { STUDENT_URL } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectSsrHtmlContains } from '../../helpers/seo'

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
