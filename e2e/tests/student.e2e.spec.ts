import { type APIRequestContext, expect, test } from '@playwright/test'

import { expectAccessibleInBothThemes } from '../helpers/a11y'
import { createSamplePdfBuffer } from '../helpers/sample-pdf'
import { expectSsrHtmlContains, expectValidSeoPage } from '../helpers/seo'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../helpers/ux-ui-audit'

const ADMIN_URL = 'http://127.0.0.1:4173'
const STUDENT_URL = 'http://127.0.0.1:4322'
const ADMIN_EMAIL = 'curator@phddz.org'
const ADMIN_PASSWORD = 'strongpassword123'
const SAMPLE_PDF_BUFFER = createSamplePdfBuffer()
const SAMPLE_PNG_BUFFER = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const SAMPLE_ZIP_BUFFER = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])

interface CategoryItem {
  id: string
  name: string
}

interface PublishedExam {
  id: string
  downloadFilename: string
}

interface PublishedCoursePack {
  id: string
}

async function ensureCategory(
  request: APIRequestContext,
  kind: 'universities' | 'specialties' | 'materials',
  name: string
): Promise<CategoryItem> {
  const created = await request.post(`${ADMIN_URL}/api/admin/categories/${kind}`, {
    data: { name }
  })
  if (created.ok()) {
    return (await created.json()) as CategoryItem
  }

  const catalogRes = await request.get(`${ADMIN_URL}/api/admin/categories`)
  const catalog = (await catalogRes.json()) as Record<string, CategoryItem[]>
  const existing = (catalog[kind] ?? []).find(
    (item) => item.name.toLowerCase() === name.toLowerCase()
  )
  if (!existing) {
    throw new Error(`Unable to ensure ${kind} category "${name}"`)
  }
  return existing
}

async function publishExam(
  request: APIRequestContext,
  input: {
    universityId: string
    specialtyId: string
    year: number
    coeff: 1 | 3
    language: 'FR' | 'EN'
    materialIds: string[]
    fileName: string
  }
): Promise<PublishedExam> {
  const response = await request.post(`${ADMIN_URL}/api/admin/exams`, {
    multipart: {
      universityId: input.universityId,
      specialtyId: input.specialtyId,
      year: String(input.year),
      coeff: String(input.coeff),
      language: input.language,
      materialIds: JSON.stringify(input.materialIds),
      file: {
        name: input.fileName,
        mimeType: 'application/pdf',
        buffer: SAMPLE_PDF_BUFFER
      }
    }
  })
  expect(response.status()).toBe(201)
  return (await response.json()) as PublishedExam
}

async function createCoursePackWithSheets(
  request: APIRequestContext,
  input: {
    universityId: string
    materialId: string
    semester: string
    academicYear: string
    language: 'FR' | 'EN'
    track: 'LMD' | 'Ing' | null
    sheets: { category: 'cours' | 'td' | 'tp'; title: string; fileName: string }[]
  }
): Promise<PublishedCoursePack> {
  const createRes = await request.post(`${ADMIN_URL}/api/admin/courses`, {
    data: {
      universityId: input.universityId,
      materialId: input.materialId,
      semester: input.semester,
      academicYear: input.academicYear,
      language: input.language,
      track: input.track
    }
  })
  expect(createRes.status()).toBe(201)
  const pack = (await createRes.json()) as PublishedCoursePack

  for (const sheet of input.sheets) {
    const uploadRes = await request.post(`${ADMIN_URL}/api/admin/courses/${pack.id}/sheets`, {
      multipart: {
        category: sheet.category,
        title: sheet.title,
        files: {
          name: sheet.fileName,
          mimeType: 'application/pdf',
          buffer: SAMPLE_PDF_BUFFER
        }
      }
    })
    expect(uploadRes.status()).toBe(201)
  }

  return pack
}

async function seedPublicArchive(request: APIRequestContext) {
  const signInRes = await request.post(`${ADMIN_URL}/api/auth/sign-in/email`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    headers: { Origin: ADMIN_URL }
  })
  expect(signInRes.ok()).toBe(true)

  const usthb = await ensureCategory(request, 'universities', 'USTHB')
  const esi = await ensureCategory(request, 'universities', 'ESI Algiers')
  const oran = await ensureCategory(request, 'universities', 'Oran 1')
  const ai = await ensureCategory(request, 'specialties', 'Artificial Intelligence')
  const ds = await ensureCategory(request, 'specialties', 'Data Science')
  const ml = await ensureCategory(request, 'materials', 'Machine Learning')
  const dl = await ensureCategory(request, 'materials', 'Deep Learning')
  const algo = await ensureCategory(request, 'materials', 'Algorithms')
  const compilation = await ensureCategory(request, 'materials', 'Compilation')
  const os = await ensureCategory(request, 'materials', 'Operating Systems')
  const emptyMaterial = await ensureCategory(request, 'materials', 'Hidden Empty Material')

  // Attach bilingual & shorthand search aliases (US-1.3)
  expect(
    (
      await request.patch(`${ADMIN_URL}/api/admin/categories/universities/${usthb.id}`, {
        data: { name: usthb.name, aliases: ['Bab Ezzouar', 'Houari Boumediene'] }
      })
    ).status()
  ).toBe(200)
  expect(
    (
      await request.patch(`${ADMIN_URL}/api/admin/categories/materials/${algo.id}`, {
        data: { name: algo.name, aliases: ['algorithmique', 'complexité', 'الخوارزميات'] }
      })
    ).status()
  ).toBe(200)

  const aiCoeff3 = await publishExam(request, {
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [ml.id, dl.id],
    fileName: 'raw_ai_c3.pdf'
  })
  const aiCoeff1 = await publishExam(request, {
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 1,
    language: 'FR',
    materialIds: [algo.id],
    fileName: 'raw_ai_c1.pdf'
  })
  const dsSolo = await publishExam(request, {
    universityId: esi.id,
    specialtyId: ds.id,
    year: 2024,
    coeff: 3,
    language: 'EN',
    materialIds: [ml.id],
    fileName: 'raw_ds_en.pdf'
  })

  const compilationPack = await createCoursePackWithSheets(request, {
    universityId: usthb.id,
    materialId: compilation.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: 'LMD',
    sheets: [
      { category: 'cours', title: 'Cours Complet', fileName: 'cours.pdf' },
      { category: 'td', title: 'TD 01: Lexical Analysis', fileName: 'td01.pdf' },
      { category: 'td', title: 'TD 02: LL(1) Parsing', fileName: 'td02.pdf' },
      { category: 'tp', title: 'TP 01: Flex', fileName: 'tp01.pdf' }
    ]
  })
  const osPack = await createCoursePackWithSheets(request, {
    universityId: esi.id,
    materialId: os.id,
    semester: 'S4',
    academicYear: '2024/2025',
    language: 'EN',
    track: 'Ing',
    sheets: [{ category: 'td', title: 'TD 01: Processes', fileName: 'os_td01.pdf' }]
  })
  const mlPack = await createCoursePackWithSheets(request, {
    universityId: usthb.id,
    materialId: ml.id,
    semester: 'S7',
    academicYear: '2024/2025',
    language: 'FR',
    track: 'LMD',
    sheets: [
      { category: 'td', title: 'TD 01: Supervised Learning', fileName: 'ml_td01.pdf' },
      { category: 'tp', title: 'TP 01: Linear Regression', fileName: 'ml_tp01.pdf' }
    ]
  })
  const emptyPack = await createCoursePackWithSheets(request, {
    universityId: oran.id,
    materialId: emptyMaterial.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: null,
    sheets: []
  })

  return { aiCoeff3, aiCoeff1, dsSolo, compilationPack, osPack, mlPack, emptyPack }
}

test.describe.serial('PhDDZ Student Archive E2E, WCAG & SEO', () => {
  let seeded: {
    aiCoeff3: PublishedExam
    aiCoeff1: PublishedExam
    dsSolo: PublishedExam
    compilationPack: PublishedCoursePack
    osPack: PublishedCoursePack
    mlPack: PublishedCoursePack
    emptyPack: PublishedCoursePack
  }

  test('seeds published papers and browses, filters, audits WCAG (EN/AR + Light/Dark) without login', async ({
    browser
  }) => {
    const adminContext = await browser.newContext()
    seeded = await seedPublicArchive(adminContext.request)
    await adminContext.close()

    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    // Home renders Smart Landing Hub and navigates to /exams without login
    await page.goto(STUDENT_URL)
    await page.getByRole('link', { name: 'Browse PhD Exams' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/exams`)
    await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
    await expect(page.getByText('3 papers')).toBeVisible()

    // Audit populated /exams in Light and Dark modes (English LTR)
    await expectAccessibleInBothThemes(page, 'student /exams (English LTR)')
    await expectUxUiCompliance(page, 'student /exams (English LTR)', {
      requireSkipLink: true,
      requireActiveNav: true
    })
    await expectVisibleKeyboardFocus(page, 'student /exams (English LTR)')

    // Multi-material filtering via searchable Materials combobox (Machine Learning + Deep Learning => only AI Coeff 3)
    await page.getByRole('combobox', { name: 'Filter by material tags' }).click()
    await page.getByRole('option', { name: /Machine Learning/i }).click()
    await expect(page.getByText('2 of 3 papers')).toBeVisible()
    await page.getByRole('option', { name: /Deep Learning/i }).click()
    await expect(page.getByText('1 of 3 papers')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/materialId=/)
    await expect(page.getByRole('button', { name: 'Remove Machine Learning filter' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove Deep Learning filter' })).toBeVisible()

    // Combine incompatible language filter to verify empty state and Reset button
    const langGroup = page.getByRole('group', { name: 'Filter by language' })
    await langGroup.getByRole('button', { name: 'EN', exact: true }).click()
    await expect(page.getByText('No matching exam papers')).toBeVisible()

    await page.getByRole('button', { name: 'Reset' }).first().click()
    await expect(page.getByText('3 papers')).toBeVisible()

    // Open fullscreen custom PDF.js preview modal directly from /exams without leaving the filtered archive
    await page
      .getByRole('button', { name: /Preview Artificial Intelligence USTHB 2025/i })
      .first()
      .click()
    const examPreviewModal = page.getByRole('dialog')
    await expect(examPreviewModal).toBeVisible()
    await expect(
      examPreviewModal.locator('[data-pdf-viewer="custom"][data-pdf-src*="/files/exams/"]')
    ).toBeVisible()
    await expect(examPreviewModal.locator('canvas[aria-label="Page 1"]')).toBeVisible()
    const desktopViewport = page.viewportSize()
    const modalBox = await examPreviewModal.boundingBox()
    expect(desktopViewport).not.toBeNull()
    expect(modalBox).not.toBeNull()
    if (desktopViewport && modalBox) {
      expect(modalBox.width).toBeGreaterThanOrEqual(desktopViewport.width - 1)
      expect(modalBox.height).toBeGreaterThanOrEqual(desktopViewport.height - 1)
    }
    await expect(examPreviewModal.getByRole('toolbar')).toHaveCount(0)
    await expect(examPreviewModal.getByRole('link', { name: /Download/i })).toHaveCount(0)
    // Click the translucent margin beside the centered PDF page to close the lightbox
    await page.mouse.click(24, 240)
    await expect(examPreviewModal).toBeHidden()
    await expect(page).toHaveURL(`${STUDENT_URL}/exams`)

    // Switch to Arabic (RTL) via top header language menu and audit WCAG in both themes
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { name: 'امتحانات الدكتوراه' })).toBeVisible()
    await expect(page.getByText('3 أوراق')).toBeVisible()

    // Verify SSR renders Arabic directly on refresh (zero English flash)
    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/exams`, [
      'lang="ar"',
      'dir="rtl"',
      'امتحانات الدكتوراه'
    ])
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { name: 'امتحانات الدكتوراه' })).toBeVisible()

    await expectAccessibleInBothThemes(page, 'student /exams (Arabic RTL)')
    await expectUxUiCompliance(page, 'student /exams (Arabic RTL)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Switch back to English (LTR)
    await page.getByRole('button', { name: 'تغيير اللغة' }).click()
    await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr')

    await publicContext.close()
  })

  test('previews exam PDF, jumps to companion paper, omits missing companion, and downloads clean filename', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()
    const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`
    const coeff1Path = `/exams/usthb-artificial-intelligence-2025-coeff-1-${seeded.aiCoeff1.id}`
    const dsSoloPath = `/exams/esi-algiers-data-science-2024-coeff-3-${seeded.dsSolo.id}`

    expect(seeded.aiCoeff3.id).toMatch(/^[a-z0-9]{10}$/)
    expect(seeded.aiCoeff1.id).toMatch(/^[a-z0-9]{10}$/)

    // Visiting raw ID or stale slug returns a permanent 301 redirect to canonical hybrid slug URL
    const rawIdRedirect = await publicContext.request.get(
      `${STUDENT_URL}/exams/${seeded.aiCoeff3.id}`,
      { maxRedirects: 0 }
    )
    expect(rawIdRedirect.status()).toBe(301)
    expect(rawIdRedirect.headers().location).toBe(coeff3Path)

    const staleSlugRedirect = await publicContext.request.get(
      `${STUDENT_URL}/exams/old-university-2020-coeff-1-${seeded.aiCoeff3.id}`,
      { maxRedirects: 0 }
    )
    expect(staleSlugRedirect.status()).toBe(301)
    expect(staleSlugRedirect.headers().location).toBe(coeff3Path)

    // Open Coeff 3 paper detail page and launch full-page preview modal
    await page.goto(`${STUDENT_URL}${coeff3Path}`)
    await expect(page.getByRole('heading', { name: 'Artificial Intelligence' })).toBeVisible()
    const examPdfPath = `/files/exams/${seeded.aiCoeff3.id}/${seeded.aiCoeff3.downloadFilename}`
    await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute(
      'download',
      seeded.aiCoeff3.downloadFilename
    )
    await expect(page.getByText(/Companion paper from the same concours/i)).toBeVisible()

    // Audit detail page in both Light and Dark modes
    await expectAccessibleInBothThemes(page, 'student /exams/[slug] (detail + companion)')
    await expectUxUiCompliance(page, 'student /exams/[slug] (detail + companion)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Open full-page custom PDF preview modal from /exams/[slug] and dismiss with Escape
    await page.getByRole('button', { name: 'Preview', exact: true }).click()
    const detailModal = page.getByRole('dialog')
    await expect(detailModal).toBeVisible()
    await expect(
      detailModal.locator(`[data-pdf-viewer="custom"][data-pdf-src="${examPdfPath}"]`)
    ).toBeVisible()
    await expect(detailModal.locator('canvas[aria-label="Page 1"]')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(detailModal).toBeHidden()

    // Jump to Coeff 1 companion paper
    await page.getByRole('link', { name: 'Open Coeff 1' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}${coeff1Path}`)
    await expect(page.getByRole('link', { name: 'Open Coeff 3' })).toBeVisible()

    // Solo paper renders zero companion banner
    await page.goto(`${STUDENT_URL}${dsSoloPath}`)
    await expect(page.getByRole('heading', { name: 'Data Science' })).toBeVisible()
    await expect(page.getByText(/Companion paper from the same concours/i)).toHaveCount(0)

    // Verify clean /files PDF URL delivery: attachment download, RFC 5987, ETag/304, Range/206, HEAD, canonical Link, and 301 filename redirect
    const downloadRes = await publicContext.request.get(`${STUDENT_URL}${examPdfPath}?download=1`)
    expect(downloadRes.status()).toBe(200)
    expect(downloadRes.headers()['content-type']).toBe('application/pdf')
    expect(downloadRes.headers()['content-disposition']).toBe(
      'attachment; filename="USTHB_2025_Artificial-Intelligence_Coeff3_FR.pdf"; filename*=UTF-8\'\'USTHB_2025_Artificial-Intelligence_Coeff3_FR.pdf'
    )
    expect(downloadRes.headers()['accept-ranges']).toBe('bytes')
    expect(downloadRes.headers()['cache-control']).toContain('public, max-age=3600')
    expect(downloadRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
    expect(downloadRes.headers().link).toBe(`<${STUDENT_URL}${coeff3Path}>; rel="canonical"`)
    const etag = downloadRes.headers().etag
    expect(etag).toMatch(/^"[0-9a-f]{32}"$/)

    const notModifiedRes = await publicContext.request.get(`${STUDENT_URL}${examPdfPath}`, {
      headers: { 'If-None-Match': etag ?? '' }
    })
    expect(notModifiedRes.status()).toBe(304)

    const partialRes = await publicContext.request.get(`${STUDENT_URL}${examPdfPath}`, {
      headers: { Range: 'bytes=0-7' }
    })
    expect(partialRes.status()).toBe(206)
    expect(partialRes.headers()['content-range']).toMatch(/^bytes 0-7\//)
    expect(await partialRes.text()).toBe('%PDF-1.7')

    const headRes = await publicContext.request.head(`${STUDENT_URL}${examPdfPath}`)
    expect(headRes.status()).toBe(200)
    expect(headRes.headers()['content-type']).toBe('application/pdf')

    const staleFilenameRedirect = await publicContext.request.get(
      `${STUDENT_URL}/files/exams/${seeded.aiCoeff3.id}/stale-old-name.pdf?download=1`,
      { maxRedirects: 0 }
    )
    expect(staleFilenameRedirect.status()).toBe(301)
    expect(staleFilenameRedirect.headers().location).toBe(`${examPdfPath}?download=1`)

    // Verify missing exam renders clean 404 page
    const missingRes = await page.goto(`${STUDENT_URL}/exams/does-not-exist`)
    expect(missingRes?.status()).toBe(404)
    await expect(page.getByText('Exam paper not found')).toBeVisible()
    await expectUxUiCompliance(page, 'student /exams/does-not-exist (404)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    await publicContext.close()
  })

  test('browses and filters university course packs on /courses, excludes empty packs, and passes WCAG (EN/AR + Light/Dark)', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    await page.goto(`${STUDENT_URL}/exams`)
    await page.evaluate(() => {
      Object.assign(window, { __softNavMarker: true })
    })
    await page.getByRole('button', { name: 'Switch to dark mode' }).click()
    await expect(page.locator('html')).toHaveClass(/dark/)

    const primaryNav = page.getByRole('navigation', { name: 'Primary navigation' })
    await expect(primaryNav.getByRole('link', { name: 'PhD Exams', exact: true })).toHaveAttribute(
      'aria-current',
      'page'
    )
    await primaryNav.getByRole('link', { name: 'Courses', exact: true }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/courses`)
    await expect(page.getByRole('heading', { name: 'Course Packs' })).toBeVisible()
    await expect(primaryNav.getByRole('link', { name: 'Courses', exact: true })).toHaveAttribute(
      'aria-current',
      'page'
    )
    const marker = await page.evaluate(
      () => (window as Window & { __softNavMarker?: boolean }).__softNavMarker
    )
    expect(marker).toBe(true)
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('button', { name: 'Switch to light mode' }).click()
    await expect(page.getByText('3 packs')).toBeVisible()

    // CON-6: empty course pack and its unused material never appear publicly
    await expect(page.getByText('Hidden Empty Material')).toHaveCount(0)

    // Audit populated /courses in Light and Dark modes (English LTR)
    await expectAccessibleInBothThemes(page, 'student /courses (English LTR)')
    await expectUxUiCompliance(page, 'student /courses (English LTR)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Filter by Semester = S5 and Has TP => only USTHB Compilation pack matches
    await page.getByRole('combobox', { name: 'Filter by semester' }).click()
    await page.getByRole('option', { name: /^S5\b/ }).click()
    const resourceGroup = page.getByRole('group', { name: 'Filter by resource type' })
    await resourceGroup.getByRole('button', { name: 'Has TP', exact: true }).click()
    await expect(page.getByText('1 of 3 packs')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Compilation' })).toBeVisible()
    await expect(page.getByText('1 Cours')).toBeVisible()
    await expect(page.getByText('2 TDs')).toBeVisible()
    await expect(page.getByText('1 TP')).toBeVisible()
    await expect(page).toHaveURL(/semester=S5/)
    await expect(page).toHaveURL(/has=tp/)

    // Reset restores all three packs
    await page.getByRole('button', { name: 'Reset' }).click()
    await expect(page.getByText('3 packs')).toBeVisible()

    // Switch to Arabic (RTL), confirm SSR reload without English flash, and audit WCAG
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(page.getByRole('heading', { name: 'حزم الدروس' })).toBeVisible()
    await expect(page.getByText('3 حزم')).toBeVisible()

    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/courses`, [
      'lang="ar"',
      'dir="rtl"',
      'حزم الدروس'
    ])
    await expectAccessibleInBothThemes(page, 'student /courses (Arabic RTL)')
    await expectUxUiCompliance(page, 'student /courses (Arabic RTL)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    await publicContext.close()
  })

  test('inspects course pack sheets in order, omits empty categories, switches preview, downloads clean filename, and handles 404', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    const compilationPath = `/courses/usthb-compilation-s5-2024-2025-${seeded.compilationPack.id}`
    const osPath = `/courses/esi-algiers-operating-systems-s4-2024-2025-${seeded.osPack.id}`

    expect(seeded.compilationPack.id).toMatch(/^[a-z0-9]{10}$/)

    // Raw course ID preserves ?sheet= query parameter across 301 redirect
    const courseRedirect = await publicContext.request.get(
      `${STUDENT_URL}/courses/${seeded.compilationPack.id}?sheet=sheet-1`,
      { maxRedirects: 0 }
    )
    expect(courseRedirect.status()).toBe(301)
    expect(courseRedirect.headers().location).toBe(`${compilationPath}?sheet=sheet-1`)

    await page.goto(`${STUDENT_URL}${compilationPath}`)
    await expect(page.getByRole('heading', { name: 'Compilation', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Cours (1)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'TDs (2)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'TPs (1)' })).toBeVisible()

    // Audit populated /courses/[slug] in Light and Dark modes
    await expectAccessibleInBothThemes(page, 'student /courses/[slug] (Compilation pack)')
    await expectUxUiCompliance(page, 'student /courses/[slug] (Compilation pack)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Open fullscreen PDF modal for TD 02, read cleanly, then close back to list
    await page.getByRole('button', { name: 'Preview TD 02: LL(1) Parsing' }).click()
    await expect(page).toHaveURL(new RegExp(`${compilationPath}\\?sheet=`))
    const sheetModal = page.getByRole('dialog')
    await expect(sheetModal).toBeVisible()
    await expect(sheetModal.getByRole('heading', { name: 'TD 02: LL(1) Parsing' })).toBeVisible()
    const customViewer = sheetModal.locator(
      `[data-pdf-viewer="custom"][data-pdf-src*="/files/courses/${seeded.compilationPack.id}/"][data-pdf-src$="USTHB_S5_Compilation_TD-02-LL-1-Parsing.pdf"]`
    )
    await expect(customViewer).toBeVisible()
    await expect(customViewer.locator('canvas[aria-label="Page 1"]')).toBeVisible()

    await sheetModal.getByRole('button', { name: 'Close preview' }).click()
    await expect(sheetModal).toBeHidden()
    await expect(page).toHaveURL(`${STUDENT_URL}${compilationPath}`)

    const downloadHref = await page
      .getByRole('link', { name: 'Download TD 02: LL(1) Parsing' })
      .getAttribute('href')
    expect(downloadHref).toMatch(
      new RegExp(
        `^/files/courses/${seeded.compilationPack.id}/[a-z0-9]{10}/USTHB_S5_Compilation_TD-02-LL-1-Parsing\\.pdf\\?download=1$`
      )
    )
    const downloadRes = await publicContext.request.get(`${STUDENT_URL}${downloadHref ?? ''}`)
    expect(downloadRes.status()).toBe(200)
    expect(downloadRes.headers()['content-type']).toBe('application/pdf')
    expect(downloadRes.headers()['content-disposition']).toBe(
      'attachment; filename="USTHB_S5_Compilation_TD-02-LL-1-Parsing.pdf"; filename*=UTF-8\'\'USTHB_S5_Compilation_TD-02-LL-1-Parsing.pdf'
    )
    expect(downloadRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
    expect(downloadRes.headers().link).toBe(`<${STUDENT_URL}${compilationPath}>; rel="canonical"`)

    // CON-6: Pack with only TD sheets omits Cours and TPs sections completely
    await page.goto(`${STUDENT_URL}${osPath}`)
    await expect(page.getByRole('heading', { name: 'Operating Systems' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'TDs (1)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /^Cours / })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: /^TPs / })).toHaveCount(0)

    // CON-6: Empty course pack and nonexistent pack both return 404
    const emptyRes = await page.goto(`${STUDENT_URL}/courses/${seeded.emptyPack.id}`)
    expect(emptyRes?.status()).toBe(404)
    await expect(page.getByText('Course pack not found')).toBeVisible()

    const missingRes = await page.goto(`${STUDENT_URL}/courses/does-not-exist`)
    expect(missingRes?.status()).toBe(404)
    await expect(page.getByText('Course pack not found')).toBeVisible()
    await expectUxUiCompliance(page, 'student /courses/does-not-exist (404)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    await publicContext.close()
  })

  test('browses /materials directory, opens Material Hubs from exams and courses, enforces CON-6, and passes WCAG', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    // US-3.4 milestone: clicking a Material tag on a PhD exam opens that Material Hub directly
    await page.goto(`${STUDENT_URL}/exams/${seeded.aiCoeff3.id}`)
    await page.getByRole('link', { name: 'Machine Learning', exact: true }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/materials/machine-learning`)
    await expect(page.getByRole('heading', { name: 'Machine Learning', level: 1 })).toBeVisible()
    await expect(page.getByText('2 PhD Exams · 1 Course Pack')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'PhD Entrance Exams (2)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Artificial Intelligence' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Data Science' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'University Course Packs (1)' })).toBeVisible()
    const mlCoursesList = page.getByRole('list', {
      name: 'University course packs for Machine Learning'
    })
    await expect(mlCoursesList.getByRole('link', { name: 'USTHB' })).toBeVisible()
    await expect(mlCoursesList.getByText('S7', { exact: true })).toBeVisible()
    await expect(mlCoursesList.getByText('2024/2025 · FR · LMD')).toBeVisible()

    await expectAccessibleInBothThemes(page, 'student /materials/[slug] (Machine Learning hub)')
    await expectUxUiCompliance(page, 'student /materials/[slug] (Machine Learning hub)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Course-only hub via Course Pack header link omits empty PhD Exams section (CON-6)
    await page.goto(`${STUDENT_URL}/courses/${seeded.compilationPack.id}`)
    await page.getByRole('link', { name: 'Study Compilation Hub' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/materials/compilation`)
    await expect(page.getByRole('heading', { name: 'Compilation', level: 1 })).toBeVisible()
    await expect(page.getByText('0 PhD Exams · 1 Course Pack')).toBeVisible()
    await expect(page.getByRole('heading', { name: /^PhD Entrance Exams/ })).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'University Course Packs (1)' })).toBeVisible()

    // Exam-only hub clicked directly from /exams row tag omits empty Course Packs section (CON-6)
    await page.goto(`${STUDENT_URL}/exams`)
    await page
      .getByRole('list', { name: 'Exam papers list' })
      .getByRole('link', { name: 'Algorithms', exact: true })
      .click()
    await expect(page).toHaveURL(`${STUDENT_URL}/materials/algorithms`)
    await expect(page.getByRole('heading', { name: 'PhD Entrance Exams (1)' })).toBeVisible()
    await expect(page.getByRole('heading', { name: /^University Course Packs/ })).toHaveCount(0)

    // CON-6: unused material and nonexistent hub both return 404
    const unusedRes = await page.goto(`${STUDENT_URL}/materials/hidden-empty-material`)
    expect(unusedRes?.status()).toBe(404)
    await expect(page.getByText('Material not found')).toBeVisible()
    await expectUxUiCompliance(page, 'student /materials/hidden-empty-material (404)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Browse /materials directory via primary navigation and verify counts, filters, and CON-6
    await page
      .getByRole('navigation', { name: 'Primary navigation' })
      .getByRole('link', { name: 'Materials', exact: true })
      .click()
    await expect(page).toHaveURL(`${STUDENT_URL}/materials`)
    await expect(page.getByRole('heading', { name: 'Materials', level: 1 })).toBeVisible()
    await expect(page.getByText('5 materials')).toBeVisible()
    await expect(page.getByText('Hidden Empty Material')).toHaveCount(0)

    await expectAccessibleInBothThemes(page, 'student /materials (English LTR)')
    await expectUxUiCompliance(page, 'student /materials (English LTR)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // Quick filter toggles & search
    const scopeGroup = page.getByRole('group', { name: 'Quick filter' })
    await scopeGroup.getByRole('button', { name: 'With PhD Exams', exact: true }).click()
    await expect(page.getByText('3 of 5 materials')).toBeVisible()
    await expect(page).toHaveURL(/only=exams/)
    await expect(page.getByRole('heading', { name: 'Compilation' })).toHaveCount(0)

    await scopeGroup.getByRole('button', { name: 'With Courses', exact: true }).click()
    await expect(page.getByText('3 of 5 materials')).toBeVisible()
    await expect(page).toHaveURL(/only=courses/)
    await expect(page.getByRole('heading', { name: 'Algorithms' })).toHaveCount(0)

    await page.getByRole('searchbox', { name: 'Filter materials' }).fill('comp')
    await expect(page.getByText('1 of 5 materials')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Compilation' })).toBeVisible()

    await page.getByRole('searchbox', { name: 'Filter materials' }).fill('')
    await scopeGroup.getByRole('button', { name: 'All', exact: true }).click()
    await expect(page.getByText('5 materials')).toBeVisible()

    // Switch to Arabic (RTL), confirm SSR HTML renders Arabic directly, and audit WCAG
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(page.getByRole('heading', { name: 'المقاييس', level: 1 })).toBeVisible()
    await expect(page.getByText('5 مقاييس')).toBeVisible()

    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/materials`, [
      'lang="ar"',
      'dir="rtl"',
      'المقاييس'
    ])
    await expectAccessibleInBothThemes(page, 'student /materials (Arabic RTL)')
    await expectUxUiCompliance(page, 'student /materials (Arabic RTL)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    await publicContext.close()
  })

  test('renders smart landing hub on / with live discovery, instant search, CON-6 exclusions, and WCAG', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    await page.goto(`${STUDENT_URL}/`)
    await expect(
      page.getByRole('heading', {
        name: 'Clean Algerian PhD Exams & Course Packs.',
        level: 1
      })
    ).toBeVisible()
    await expect(page.getByText('3 PhD Exams · 3 Course Packs · 2 Universities')).toBeVisible()

    // CON-6: inactive university (Oran 1) and empty material never appear on arrival
    await expect(page.getByRole('link', { name: /Oran 1/i })).toHaveCount(0)
    await expect(page.getByText('Hidden Empty Material')).toHaveCount(0)

    // Each top-level landing band should fill at least the viewport below the sticky header
    const viewport = page.viewportSize()
    const headerBox = await page.locator('header').boundingBox()
    expect(viewport).not.toBeNull()
    expect(headerBox).not.toBeNull()
    if (viewport && headerBox) {
      const minSectionHeight = viewport.height - headerBox.height - 2
      for (const sectionId of [
        'hero-title',
        'workflows-title',
        'hubs-title',
        'activity-title',
        'community-title'
      ]) {
        const sectionBox = await page
          .locator(`section[aria-labelledby="${sectionId}"]`)
          .boundingBox()
        expect(sectionBox).not.toBeNull()
        if (sectionBox) {
          expect(sectionBox.height).toBeGreaterThanOrEqual(minSectionHeight)
        }
      }
    }

    // Audit / Smart Landing Hub in Light and Dark modes (English LTR)
    await expectAccessibleInBothThemes(page, 'student / (Smart Landing Hub, English LTR)')
    await expectUxUiCompliance(page, 'student / (Smart Landing Hub, English LTR)', {
      requireSkipLink: true
    })
    await expectVisibleKeyboardFocus(page, 'student / (Smart Landing Hub, English LTR)')

    // A slight wheel nudge steps immediately to the next section without waiting for CSS snap settle
    const scrollPaddingTop = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollPaddingTop
    )
    expect(scrollPaddingTop).toBe('56px')

    const wayfindingNav = page.getByRole('navigation', { name: 'Landing page sections' })
    await expect(wayfindingNav.getByRole('link', { name: 'Search Archive' })).toHaveAttribute(
      'aria-current',
      'location'
    )

    await page.mouse.wheel(0, 60)
    await expect
      .poll(async () =>
        Math.round(
          await page
            .locator('section[aria-labelledby="workflows-title"]')
            .evaluate((el) => el.getBoundingClientRect().top)
        )
      )
      .toBe(56)
    await expect(wayfindingNav.getByRole('link', { name: 'Study Libraries' })).toHaveAttribute(
      'aria-current',
      'location'
    )

    await page.mouse.wheel(0, -60)
    await expect.poll(async () => page.evaluate(() => Math.round(window.scrollY))).toBe(0)
    await expect(wayfindingNav.getByRole('link', { name: 'Search Archive' })).toHaveAttribute(
      'aria-current',
      'location'
    )

    // Wayfinding rail dot click uses the same fast aligned scroll
    await wayfindingNav.getByRole('link', { name: 'Study Libraries' }).click()
    await expect
      .poll(async () =>
        Math.round(
          await page
            .locator('section[aria-labelledby="workflows-title"]')
            .evaluate((el) => el.getBoundingClientRect().top)
        )
      )
      .toBe(56)
    await expect(wayfindingNav.getByRole('link', { name: 'Study Libraries' })).toHaveAttribute(
      'aria-current',
      'location'
    )
    const stickyHeaderTop = await page
      .locator('header')
      .evaluate((el) => Math.round(el.getBoundingClientRect().top))
    expect(stickyHeaderTop).toBe(0)

    // Role workflow quick-jump: clicking S5 semester pill opens /courses?semester=S5 directly
    await page.getByRole('link', { name: 'Browse S5 course packs' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/courses?semester=S5`)
    await expect(page.getByRole('heading', { name: 'Compilation' })).toBeVisible()

    // Return to / via logo link and verify instant multi-term search + normal scroll behavior
    await page.getByRole('link', { name: 'PhDDZ' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/`)
    await page.getByRole('button', { name: 'Compilation S5', exact: true }).click()
    await expect(page).toHaveURL(/\/\?q=Compilation/)
    await expect(page.getByRole('heading', { name: 'University Course Packs (1)' })).toBeVisible()
    const searchScrollBefore = await page.evaluate(() => Math.round(window.scrollY))
    await page.mouse.wheel(0, 60)
    await expect
      .poll(
        async () => (await page.evaluate(() => Math.round(window.scrollY))) - searchScrollBefore
      )
      .toBeLessThan(120)

    // Keyboard shortcut '/' focuses search input; category search aliases match live (US-1.3)
    await page.getByRole('button', { name: 'Clear search' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/`)
    await page.keyboard.press('/')
    const searchInput = page.getByRole('searchbox', { name: 'Search archive' })
    await expect(searchInput).toBeFocused()

    await searchInput.fill('Bab Ezzouar complexite')
    await expect(page.getByRole('heading', { name: 'PhD Entrance Exams (2)' })).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'PhD Entrance Exams (2)' }).getByRole('listitem').first()
    ).toContainText('Algorithms')

    await searchInput.fill('الخوارزميات')
    await expect(page.getByText('Matching Material Hubs:')).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'PhD Entrance Exams (1)' }).getByRole('listitem').first()
    ).toContainText('Algorithms')

    // Zero matches show clear fallback links
    await searchInput.fill('quantum photonics 2099')
    await expect(page.getByText('No matching exams or course packs')).toBeVisible()

    await page
      .getByLabel('Instant search results')
      .getByRole('button', { name: 'Clear search' })
      .click()
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(
      page.getByRole('heading', {
        name: 'امتحانات الدكتوراه وحزم الدروس الجامعية بالجزائر، مؤرشفة بنظافة.',
        level: 1
      })
    ).toBeVisible()

    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/`, [
      'lang="ar"',
      'dir="rtl"',
      'امتحانات الدكتوراه وحزم الدروس الجامعية بالجزائر، مؤرشفة بنظافة.'
    ])
    await expectAccessibleInBothThemes(page, 'student / (Smart Landing Hub, Arabic RTL)')
    await expectUxUiCompliance(page, 'student / (Smart Landing Hub, Arabic RTL)', {
      requireSkipLink: true
    })

    await publicContext.close()
  })

  test('satisfies technical SEO checks across SSR HTML, meta tags, JSON-LD, robots.txt, and sitemap.xml', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    // 1. Verify raw SSR HTML (no JavaScript) includes headings, real exam metadata, and JSON-LD
    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/`, [
      '<h1',
      'Clean Algerian PhD Exams &amp; Course Packs.',
      'SearchAction',
      'CollectionPage'
    ])
    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/exams`, [
      '<h1',
      'PhD Exams',
      'Artificial Intelligence',
      'application/ld+json',
      'CollectionPage'
    ])
    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/courses`, [
      '<h1',
      'Course Packs',
      'Compilation',
      'application/ld+json',
      'CollectionPage'
    ])
    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/materials`, [
      '<h1',
      'Materials',
      'Machine Learning',
      'application/ld+json',
      'CollectionPage'
    ])
    await expectSsrHtmlContains(
      publicContext.request,
      `${STUDENT_URL}/materials/machine-learning`,
      [
        '<h1',
        'Machine Learning',
        'Artificial Intelligence',
        'USTHB',
        'S7',
        '2024/2025 · FR · LMD',
        'CollectionPage',
        'BreadcrumbList'
      ]
    )
    const coeff3Path = `/exams/usthb-artificial-intelligence-2025-coeff-3-${seeded.aiCoeff3.id}`
    const coeff1Path = `/exams/usthb-artificial-intelligence-2025-coeff-1-${seeded.aiCoeff1.id}`
    const compilationPath = `/courses/usthb-compilation-s5-2024-2025-${seeded.compilationPack.id}`

    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}${coeff3Path}`, [
      '<h1',
      'Artificial Intelligence',
      'Machine Learning',
      'LearningResource',
      'BreadcrumbList'
    ])
    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}${compilationPath}`, [
      '<h1',
      'Compilation',
      'TD 02: LL(1) Parsing',
      'LearningResource',
      'BreadcrumbList'
    ])

    // 1b. Verify Arabic SSR HTML responds with localized title, description, og:locale, og:image, and Vary: Cookie
    await expectSsrHtmlContains(
      publicContext.request,
      `${STUDENT_URL}/`,
      [
        'lang="ar"',
        'dir="rtl"',
        'أرشيف امتحانات الدكتوراه وحزم الدروس | PhDDZ',
        'property="og:locale" content="ar_DZ"',
        '/og-image-ar.png'
      ],
      { Cookie: 'phddz-lang=ar' }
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
      const assetRes = await publicContext.request.get(`${STUDENT_URL}${assetPath}`)
      expect(assetRes.status(), `Expected 200 for ${assetPath}`).toBe(200)
    }

    const pdfHeadersRes = await publicContext.request.get(
      `${STUDENT_URL}/files/exams/${seeded.aiCoeff3.id}/${seeded.aiCoeff3.downloadFilename}`
    )
    expect(pdfHeadersRes.status()).toBe(200)
    expect(pdfHeadersRes.headers()['x-robots-tag']).toBe('noindex, nofollow')
    expect(pdfHeadersRes.headers().link).toBe(`<${STUDENT_URL}${coeff3Path}>; rel="canonical"`)

    // 2. Verify / and /exams canonical metadata & JSON-LD
    await page.goto(`${STUDENT_URL}/`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/`,
      ogType: 'website',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['Organization', 'WebSite', 'CollectionPage']
    })

    await page.goto(`${STUDENT_URL}/?q=Compilation`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/`,
      ogType: 'website',
      robotsPolicy: 'noindex-follow',
      expectedSchemaTypes: ['Organization', 'WebSite', 'CollectionPage']
    })

    await page.goto(`${STUDENT_URL}/exams`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/exams`,
      ogType: 'website',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['WebSite', 'CollectionPage']
    })

    // 3. Verify filtered query URL emits noindex, follow while pointing canonical to /exams
    await page.goto(`${STUDENT_URL}/exams?language=FR`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/exams`,
      ogType: 'website',
      robotsPolicy: 'noindex-follow',
      expectedSchemaTypes: ['WebSite', 'CollectionPage']
    })

    // 3b. Verify /courses and filtered /courses SEO metadata
    await page.goto(`${STUDENT_URL}/courses`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/courses`,
      ogType: 'website',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['WebSite', 'CollectionPage']
    })

    await page.goto(`${STUDENT_URL}/courses?semester=S5`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/courses`,
      ogType: 'website',
      robotsPolicy: 'noindex-follow',
      expectedSchemaTypes: ['WebSite', 'CollectionPage']
    })

    await page.goto(`${STUDENT_URL}${compilationPath}`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}${compilationPath}`,
      ogType: 'article',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['LearningResource', 'BreadcrumbList']
    })

    await page.goto(`${STUDENT_URL}/courses/does-not-exist`)
    await expectValidSeoPage(page, {
      canonicalUrl: null,
      ogType: 'website',
      robotsPolicy: 'noindex-nofollow',
      expectedH1Count: 1
    })

    // 3c. Verify /materials directory and Material Hub SEO metadata
    await page.goto(`${STUDENT_URL}/materials`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/materials`,
      ogType: 'website',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['WebSite', 'CollectionPage']
    })

    await page.goto(`${STUDENT_URL}/materials?only=exams`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/materials`,
      ogType: 'website',
      robotsPolicy: 'noindex-follow',
      expectedSchemaTypes: ['WebSite', 'CollectionPage']
    })

    await page.goto(`${STUDENT_URL}/materials/machine-learning`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/materials/machine-learning`,
      ogType: 'website',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['CollectionPage', 'BreadcrumbList']
    })

    await page.goto(`${STUDENT_URL}/materials/hidden-empty-material`)
    await expectValidSeoPage(page, {
      canonicalUrl: null,
      ogType: 'website',
      robotsPolicy: 'noindex-nofollow',
      expectedH1Count: 1
    })

    // 3d. Verify /contribute SEO metadata
    await page.goto(`${STUDENT_URL}/contribute`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/contribute`,
      ogType: 'website',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['WebSite', 'WebPage']
    })

    await page.goto(`${STUDENT_URL}/contribute?mode=file`)
    await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}/contribute`,
      ogType: 'website',
      robotsPolicy: 'noindex-follow',
      expectedSchemaTypes: ['WebSite', 'WebPage']
    })

    // 4. Verify Coeff 3 and Coeff 1 pages pass SEO checks and have distinct <title> tags
    await page.goto(`${STUDENT_URL}${coeff3Path}`)
    const coeff3Seo = await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}${coeff3Path}`,
      ogType: 'article',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['LearningResource', 'BreadcrumbList']
    })

    await page.goto(`${STUDENT_URL}${coeff1Path}`)
    const coeff1Seo = await expectValidSeoPage(page, {
      canonicalUrl: `${STUDENT_URL}${coeff1Path}`,
      ogType: 'article',
      robotsPolicy: 'index',
      expectedSchemaTypes: ['LearningResource', 'BreadcrumbList']
    })
    expect(coeff3Seo.title).not.toBe(coeff1Seo.title)

    // 5. Verify entity and global 404 pages return 404, omit canonical, emit noindex, nofollow, and sync title on language toggle
    await page.goto(`${STUDENT_URL}/exams/does-not-exist`)
    await expectValidSeoPage(page, {
      canonicalUrl: null,
      ogType: 'website',
      robotsPolicy: 'noindex-nofollow',
      expectedH1Count: 1
    })

    const globalNotFoundRes = await page.goto(`${STUDENT_URL}/this-page-does-not-exist`)
    expect(globalNotFoundRes?.status()).toBe(404)
    await expect(page.getByRole('heading', { name: 'Page not found', level: 1 })).toBeVisible()
    await expectValidSeoPage(page, {
      canonicalUrl: null,
      ogType: 'website',
      robotsPolicy: 'noindex-nofollow',
      expectedH1Count: 1
    })
    await expectAccessibleInBothThemes(page, 'student 404 page (English LTR)')
    await expectUxUiCompliance(page, 'student 404 page (English LTR)', {
      requireSkipLink: true
    })

    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(page.getByRole('heading', { name: 'الصفحة غير موجودة', level: 1 })).toBeVisible()
    await expect(page).toHaveTitle('الصفحة غير موجودة | PhDDZ')
    await expectAccessibleInBothThemes(page, 'student 404 page (Arabic RTL)')
    await expectUxUiCompliance(page, 'student 404 page (Arabic RTL)', {
      requireSkipLink: true
    })

    await page.getByRole('button', { name: 'تغيير اللغة' }).click()
    await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
    await expect(page).toHaveTitle('Page Not Found | PhDDZ')
    await page.getByRole('link', { name: 'Back to Home' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/`)

    // 6. Verify robots.txt blocks /api/, sets Cache-Control, and links sitemap.xml
    const robotsRes = await publicContext.request.get(`${STUDENT_URL}/robots.txt`)
    expect(robotsRes.status()).toBe(200)
    expect(robotsRes.headers()['content-type']).toContain('text/plain')
    expect(robotsRes.headers()['cache-control']).toContain('max-age=')
    const robotsText = await robotsRes.text()
    expect(robotsText).toContain('Allow: /')
    expect(robotsText).toContain('Disallow: /api/')
    expect(robotsText).toContain(`Sitemap: ${STUDENT_URL}/sitemap.xml`)

    // 7. Verify sitemap.xml lists /exams and published exams with <lastmod> and Cache-Control
    const sitemapRes = await publicContext.request.get(`${STUDENT_URL}/sitemap.xml`)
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

    await publicContext.close()
  })

  test('submits anonymous contributions, preserves typed note on error, enforces CON-2 isolation, and passes WCAG (EN/AR + Light/Dark)', async ({
    browser
  }) => {
    const publicContext = await browser.newContext()
    const page = await publicContext.newPage()

    // Navigate from landing page Community CTA to /contribute without login
    await page.goto(STUDENT_URL)
    await page.getByRole('link', { name: 'Send exams or files' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
    await expect(page.getByRole('heading', { name: 'Contribute to PhDDZ' })).toBeVisible()

    // Audit /contribute form in Light and Dark modes (English LTR)
    await expectAccessibleInBothThemes(page, 'student /contribute (English LTR)')
    await expectUxUiCompliance(page, 'student /contribute (English LTR)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    // 1. Landing on /contribute shows only the 3 mode choices (form hidden until a mode is chosen)
    await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Send contribution' })).toHaveCount(0)

    // Pick "Files only": chooser hides, form appears with Change button and dropzone only
    await page.getByRole('button', { name: /Files only/i }).click()
    await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toHaveCount(0)
    await expect(page.getByLabel('Notes, links, or request')).toHaveCount(0)
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('alert')).toContainText('Attach at least one file before sending.')

    // 2. Multi-file upload (PDF + PNG + ZIP) in "Files only" mode
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles([
      { name: 'usthb_raw.pdf', mimeType: 'application/pdf', buffer: SAMPLE_PDF_BUFFER },
      { name: 'scan_page.png', mimeType: 'image/png', buffer: SAMPLE_PNG_BUFFER },
      { name: 'archive_pack.zip', mimeType: 'application/zip', buffer: SAMPLE_ZIP_BUFFER }
    ])
    await expect(page.getByText('3 files attached')).toBeVisible()
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
    await expect(page.getByText('3 files received')).toBeVisible()
    await expect(page.getByText('usthb_raw.pdf')).toBeVisible()
    await expect(page.getByText('scan_page.png')).toBeVisible()
    await expect(page.getByText('archive_pack.zip')).toBeVisible()

    // 3. Reset returns to mode chooser; pick "Text or link" (zero files)
    await page.getByRole('button', { name: 'Send another contribution' }).click()
    await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
    await page.getByRole('button', { name: /Text or link/i }).click()
    await expect(fileInput).toHaveCount(0)
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('alert')).toContainText(
      'Enter a note, link, or request before sending.'
    )

    const privateSentinel = 'CON2_E2E_PRIVATE_DRIVE_LINK_9402'
    const noteInput = page.getByLabel('Notes, links, or request')
    await noteInput.fill(`https://drive.google.com/drive/folders/${privateSentinel}`)
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
    await expect(page.getByText('Anonymous')).toBeVisible()
    await expect(page.getByText(privateSentinel)).toBeVisible()

    // 4. Changing mind via "All options" and browser Back preserves typed note (CON-7)
    await page.getByRole('button', { name: 'Send another contribution' }).click()
    await page.getByRole('button', { name: /Text or link/i }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/contribute#note`)
    await noteInput.fill('Keep this note safe while testing invalid files')
    await page.goBack()
    await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
    await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
    await page.getByRole('button', { name: /Text or link/i }).click()
    await page.getByRole('button', { name: 'All options' }).click()
    await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
    await expect(page.getByRole('heading', { name: 'What are you sharing?' })).toBeVisible()
    await page.getByRole('button', { name: /Files & note/i }).click()
    await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')

    // Missing file in "Files & note" triggers clear validation error
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('alert')).toContainText('Attach at least one file before sending.')

    await fileInput.setInputFiles({
      name: 'malware.exe',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from([0x4d, 0x5a, 0x90, 0x00])
    })
    await expect(page.getByRole('alert')).toContainText('malware.exe')
    await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')

    // 5. Server-side magic-byte rejection of spoofed PDF preserves the typed note (CON-7)
    await fileInput.setInputFiles({
      name: 'spoofed.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('not really a pdf document')
    })
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('alert')).toContainText('does not match a valid PDF document')
    await expect(noteInput).toHaveValue('Keep this note safe while testing invalid files')
    await page.getByRole('button', { name: 'Remove spoofed.pdf' }).click()

    // 6. Combined files + note + optional contributor handle
    await fileInput.setInputFiles({
      name: 'esi_2025.pdf',
      mimeType: 'application/pdf',
      buffer: SAMPLE_PDF_BUFFER
    })
    await noteInput.fill('ESI 2025 AI exam with solutions')
    await page.getByLabel('Your name or handle (optional)').fill('@amina_esi')
    await page.getByRole('button', { name: 'Send contribution' }).click()
    await expect(page.getByRole('heading', { name: 'Contribution received' })).toBeVisible()
    await expect(page.getByText('@amina_esi')).toBeVisible()
    await expect(page.getByText('1 file received')).toBeVisible()
    await expect(page.getByText('ESI 2025 AI exam with solutions')).toBeVisible()

    // 7. Switch to Arabic RTL on /contribute, verify SSR + WCAG in Light & Dark modes
    await page.getByRole('button', { name: 'Send another contribution' }).click()
    await page.getByRole('button', { name: 'Change language' }).click()
    await page.getByRole('menuitem', { name: 'Arabic' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { name: 'ساهم في أرشيف PhDDZ' })).toBeVisible()

    await expectSsrHtmlContains(publicContext.request, `${STUDENT_URL}/contribute`, [
      'lang="ar"',
      'dir="rtl"',
      'ساهم في أرشيف PhDDZ'
    ])
    await expectAccessibleInBothThemes(page, 'student /contribute (Arabic RTL)')
    await expectUxUiCompliance(page, 'student /contribute (Arabic RTL)', {
      requireSkipLink: true,
      requireActiveNav: true
    })

    await page.getByRole('button', { name: 'تغيير اللغة' }).click()
    await page.getByRole('menuitem', { name: 'الإنجليزية' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')

    // 8. CON-2 Private Inbox isolation: no public GET /api/submissions and zero archive leakage
    const publicGetRes = await publicContext.request.get(`${STUDENT_URL}/api/submissions`)
    expect([404, 405]).toContain(publicGetRes.status())

    await page.goto(`${STUDENT_URL}/?q=${encodeURIComponent(privateSentinel)}`)
    await expect(page.getByText('No matching exams or course packs')).toBeVisible()

    await page.goto(`${STUDENT_URL}/exams`)
    await expect(page.getByText('3 papers')).toBeVisible()

    await publicContext.close()
  })
})
