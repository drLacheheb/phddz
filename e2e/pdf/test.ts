import process from 'node:process'

import { type BrowserContext, type Page, test as base } from '@playwright/test'

import { withTestApi } from '../fixtures/api'
import { examPdf } from './fixtures'
import { admin, seed, student } from './seed'

interface PublishedPdf {
  id: string
  size: number
  cookies: Awaited<ReturnType<BrowserContext['cookies']>>
}

// All PDF cases read the same immutable document. Network failures and
// alternate file contents are simulated only within the current page.
export const test = base.extend<{ adminPage: Page }, { pdf: PublishedPdf }>({
  pdf: [
    async ({ playwright }, use) => {
      async function publish() {
        const request = await playwright.request.newContext()
        try {
          const file = process.env.PDF_BENCH ? examPdf(50, 48 * 1024) : examPdf()
          const id = await seed(request, file)
          const { cookies } = await request.storageState()
          await use({ id, cookies, size: file.length })
        } finally {
          await request.dispose()
        }
      }
      if (process.env.PDF_PRODUCTION) {
        await publish()
      } else {
        await withTestApi({ admin, student, port: '4102' }, publish)
      }
    },
    { scope: 'worker' }
  ],
  adminPage: async ({ page, pdf }, use) => {
    await page.context().addCookies(pdf.cookies)
    await use(page)
  }
})
