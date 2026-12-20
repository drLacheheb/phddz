import { type APIRequestContext, expect, type Page, test as base } from '@playwright/test'

import { withTestApi } from './api'
import { seedPublicArchive } from './archive'
import { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, ADMIN_URL, STUDENT_URL } from './constants'
import { apiPort } from './runtime'

interface Fixtures {
  api: undefined
  adminRequest: APIRequestContext
  adminPage: Page
  archive: Awaited<ReturnType<typeof seedPublicArchive>>
}

export const test = base.extend<Fixtures>({
  api: [
    async ({ baseURL }, use) => {
      await withTestApi({ admin: baseURL ?? ADMIN_URL, student: STUDENT_URL, port: apiPort }, () =>
        use(undefined)
      )
    },
    { auto: true }
  ],
  adminRequest: async ({ request }, use) => {
    const credentials = { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
    const headers = { Origin: ADMIN_URL }
    const setup = await request.post('/api/setup/admin', {
      headers,
      data: { ...credentials, name: ADMIN_NAME }
    })
    expect(setup.status()).toBe(201)
    await expect(
      await request.post('/api/auth/sign-in/email', { headers, data: credentials })
    ).toBeOK()
    await use(request)
  },
  adminPage: async ({ adminRequest, page }, use) => {
    await page.context().addCookies((await adminRequest.storageState()).cookies)
    await use(page)
  },
  archive: async ({ adminRequest }, use) => {
    await use(await seedPublicArchive(adminRequest))
  }
})
