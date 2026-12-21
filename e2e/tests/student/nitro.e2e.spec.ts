import { once } from 'node:events'
import { createServer } from 'node:http'

import { expect, test } from '@playwright/test'

import { withNitro } from '../../fixtures/api'
import { seedPublicArchive } from '../../fixtures/archive'
import { SAMPLE_PDF_BUFFER, STUDENT_URL } from '../../fixtures/constants'
import { withMockRedis } from '../../fixtures/redis'
import { test as archiveTest } from '../../fixtures/test'

const emptyPage = {
  items: [],
  pagination: {
    page: 1,
    pageSize: 100,
    totalPages: 1,
    totalItems: 0,
    hasNextPage: false,
    hasPreviousPage: false
  },
  facets: {
    totalPapers: 0,
    totalPacks: 0,
    universities: [],
    specialties: [],
    materials: [],
    years: [],
    coeffs: [],
    languages: [],
    academicYears: [],
    semesters: [],
    categories: []
  }
}

test('retries incomplete sitemaps and caches only complete results', async ({ request }) => {
  let failure: 'materials' | 'page' | 'partial' | null = 'materials'
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', STUDENT_URL)
    const materials = url.pathname === '/api/materials'
    if ((materials && failure === 'materials') || url.searchParams.get('page') === '2') {
      res.writeHead(503).end()
      return
    }
    if (failure === 'page' && url.pathname === '/api/exams') {
      const pagination = {
        ...emptyPage.pagination,
        totalPages: 2,
        totalItems: 101,
        hasNextPage: true
      }
      res.end(JSON.stringify({ ...emptyPage, pagination }))
      return
    }
    if (failure === 'partial' && materials) {
      res.end(JSON.stringify({ items: [], totalMaterials: 1 }))
      return
    }
    res.end(JSON.stringify(materials ? { items: [], totalMaterials: 0 } : emptyPage))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const address = server.address()
    if (!address || typeof address === 'string') {
      throw new Error('Test catalog did not bind to a TCP port')
    }
    await withNitro(
      { student: new URL(STUDENT_URL), apiUrl: `http://127.0.0.1:${String(address.port)}` },
      async () => {
        const sitemap = () => request.get(`${STUDENT_URL}/sitemap.xml`)
        for (const error of ['materials', 'page', 'partial'] as const) {
          failure = error
          const response = await sitemap()
          expect(response.status()).toBe(503)
          expect(response.headers()['cache-control']).toBe('no-store')
        }
        failure = null
        const valid = await sitemap()
        expect(valid.status()).toBe(200)
        expect(await valid.text()).toContain(`<loc>${STUDENT_URL}/exams</loc>`)
        failure = 'materials'
        expect(await (await sitemap()).text()).toBe(await valid.text())
        expect((await request.get(`${STUDENT_URL}/sitemaps/materials-1.xml`)).status()).toBe(503)
        failure = null
        expect((await request.get(`${STUDENT_URL}/sitemaps/materials-1.xml`)).status()).toBe(404)
      }
    )
  } finally {
    server.close()
  }
})

test('shares cached sitemaps across Nitro instances via Redis and fails open when offline', async ({
  request
}) => {
  let available = true
  const api = createServer((req, res) => {
    if (!available) {
      res.writeHead(503).end()
      return
    }
    const url = new URL(req.url ?? '/', STUDENT_URL)
    res.end(
      JSON.stringify(
        url.pathname === '/api/materials' ? { items: [], totalMaterials: 0 } : emptyPage
      )
    )
  })
  api.listen(0, '127.0.0.1')
  await once(api, 'listening')
  try {
    const address = api.address()
    if (!address || typeof address === 'string') {
      throw new Error('Test catalog did not bind to a TCP port')
    }
    const apiUrl = `http://127.0.0.1:${String(address.port)}`
    const student = new URL(STUDENT_URL)
    let firstXml = ''
    let closedRedisUrl = ''

    await withMockRedis(async ({ url, entries }) => {
      closedRedisUrl = url
      await withNitro({ student, apiUrl, redisUrl: url }, async () => {
        const response = await request.get(`${STUDENT_URL}/sitemap.xml`)
        expect(response.status()).toBe(200)
        firstXml = await response.text()
        expect(firstXml).toContain(`<loc>${STUDENT_URL}/exams</loc>`)
        await expect.poll(() => entries.size).toBeGreaterThan(0)
      })
      const cached = [...entries.entries()].find(([key]) => key.startsWith('phddz:student:cache:'))
      expect(cached?.[1].ttl).toBe(90_000)

      available = false
      await withNitro({ student, apiUrl, redisUrl: url }, async () => {
        const response = await request.get(`${STUDENT_URL}/sitemap.xml`)
        expect(response.status()).toBe(200)
        expect(await response.text()).toBe(firstXml)
      })
    })

    available = true
    await withNitro({ student, apiUrl, redisUrl: closedRedisUrl }, async () => {
      const response = await request.get(`${STUDENT_URL}/sitemap.xml`)
      expect(response.status()).toBe(200)
      expect(await response.text()).toBe(firstXml)
    })
  } finally {
    api.close()
  }
})

archiveTest(
  'reuses hydrated exams and revalidates on navigation after a minute',
  async ({ page, adminRequest }) => {
    let requests = 0
    page.on('request', (req) => {
      if (new URL(req.url()).pathname.startsWith('/_serverFn/')) {
        requests++
      }
    })
    await page.clock.install()
    await page.goto(`${STUDENT_URL}/exams`)
    const header = page.locator('header')
    const revisit = async () => {
      await header.locator('a[href="/contribute"]').click()
      await expect(page.getByRole('heading', { name: 'Contribute to PhDDZ' })).toBeVisible()
      await header.locator('a[href="/exams"]').click()
      await expect(page.getByRole('heading', { name: 'PhD Exams', exact: true })).toBeVisible()
    }
    await revisit()
    expect(requests).toBe(0)
    await page.clock.fastForward(61_000)
    const refresh = page.waitForResponse('**/_serverFn/**')
    await revisit()
    expect(requests).toBe(1)
    expect((await refresh).headers()['cache-control']).toBe('no-store')

    await seedPublicArchive(adminRequest)
    await page.clock.fastForward(61_000)
    await revisit()
    await expect(page.getByText('3 papers', { exact: true })).toBeVisible()
  }
)

archiveTest('opens the note form from the mode query parameter', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(`${STUDENT_URL}/contribute?mode=note`)
  await expect(page.getByLabel('Notes, links, or request')).toBeEditable()
  await expect(page.getByRole('button', { name: 'Send contribution' })).toBeEnabled()
  await page.getByRole('button', { name: 'All options' }).click()
  await expect(page).toHaveURL(`${STUDENT_URL}/contribute`)
  expect(errors).toEqual([])
})

archiveTest('accepts two 25 MiB files and rejects oversized uploads', async () => {
  const limit = 25 * 1024 * 1024
  const pdf = new Blob(
    [new Uint8Array(SAMPLE_PDF_BUFFER), new Uint8Array(limit - SAMPLE_PDF_BUFFER.length)],
    { type: 'application/pdf' }
  )
  const submit = (...files: Blob[]) => {
    const body = new FormData()
    body.set('mode', 'files')
    for (const [i, file] of files.entries()) {
      body.append('files', file, `${String(i)}.pdf`)
    }
    return fetch(`${STUDENT_URL}/api/submissions`, {
      method: 'POST',
      headers: { Origin: STUDENT_URL },
      body
    })
  }
  const response = await submit(pdf, pdf)
  expect(response.status).toBe(201)
  const receipt = (await response.json()) as { files: { fileSizeBytes: number }[] }
  expect(receipt.files.map((file) => file.fileSizeBytes)).toEqual([limit, limit])
  const oversized = new Blob([pdf, ' '], { type: pdf.type })
  expect((await submit(oversized)).status).toBe(413)
  expect((await submit(pdf, pdf, pdf.slice(0, 5 * 1024 * 1024, pdf.type))).status).toBe(413)
})
