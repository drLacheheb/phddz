import process from 'node:process'

import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test'

const ADMIN_PORT = '4173'
const ADMIN_URL = `http://127.0.0.1:${ADMIN_PORT}`

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: ADMIN_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure'
  },
  projects: [
    {
      name: 'chromium',
      testMatch: /.*\.e2e\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] }
    },
    {
      name: 'mobile-chromium',
      testMatch: /.*\.mobile\.spec\.ts/,
      dependencies: ['chromium'],
      use: {
        ...devices['Pixel 5'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true
      }
    }
  ],
  webServer: testServers('e2e', '4100', ADMIN_PORT, '4322')
})

export function testServers(
  name: 'e2e' | 'pdf',
  apiPort: string,
  adminPort: string,
  studentPort: string
): PlaywrightTestConfig['webServer'] {
  const apiUrl = `http://127.0.0.1:${apiPort}`
  const adminUrl = `http://127.0.0.1:${adminPort}`
  const studentUrl = `http://127.0.0.1:${studentPort}`
  const dir = `/tmp/phddz-${name}`
  return [
    {
      cwd: process.cwd(),
      command: `rm -rf ${dir} && pnpm --filter api db:migrate && node apps/api/dist/index.js`,
      url: `${apiUrl}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        PORT: apiPort,
        DATABASE_URL: `${dir}/pglite`,
        STORAGE_ROOT: `${dir}/storage`,
        BETTER_AUTH_URL: adminUrl,
        ALLOWED_ORIGINS: `${adminUrl},${studentUrl}`,
        BETTER_AUTH_SECRET: 'e2e_test_secret_key_must_be_at_least_32_characters_long'
      }
    },
    {
      cwd: process.cwd(),
      // Read-only preview servers can share the build on separate test ports.
      command: `pnpm --filter admin preview --host 127.0.0.1 --port ${adminPort} --strictPort --bypass-lock`,
      url: adminUrl,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_PROXY_TARGET: apiUrl
      }
    },
    {
      cwd: process.cwd(),
      command: 'node apps/student/dist/server/entry.mjs',
      url: `${studentUrl}/exams`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: studentPort,
        API_INTERNAL_URL: apiUrl,
        PUBLIC_API_URL: apiUrl,
        PUBLIC_SITE_URL: studentUrl
      }
    }
  ]
}
