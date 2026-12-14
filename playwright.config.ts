import process from 'node:process'

import { defineConfig, devices } from '@playwright/test'

const API_PORT = '4100'
const ADMIN_PORT = '4173'
const STUDENT_PORT = '4322'
const ADMIN_URL = `http://127.0.0.1:${ADMIN_PORT}`
const STUDENT_URL = `http://127.0.0.1:${STUDENT_PORT}`
const API_URL = `http://127.0.0.1:${API_PORT}`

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
  webServer: [
    {
      command:
        'rm -rf /tmp/phddz-e2e && pnpm --filter api db:migrate && node apps/api/dist/index.js',
      url: `${API_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...process.env,
        PORT: API_PORT,
        DATABASE_URL: '/tmp/phddz-e2e/pglite',
        STORAGE_ROOT: '/tmp/phddz-e2e/storage',
        BETTER_AUTH_URL: ADMIN_URL,
        ALLOWED_ORIGINS: `${ADMIN_URL},${STUDENT_URL}`,
        BETTER_AUTH_SECRET: 'e2e_test_secret_key_must_be_at_least_32_characters_long'
      }
    },
    {
      command: `pnpm --filter admin preview --host 127.0.0.1 --port ${ADMIN_PORT} --strictPort`,
      url: ADMIN_URL,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        VITE_API_PROXY_TARGET: API_URL
      }
    },
    {
      command: 'node apps/student/dist/server/entry.mjs',
      url: `${STUDENT_URL}/exams`,
      reuseExistingServer: false,
      timeout: 30_000,
      env: {
        ...process.env,
        HOST: '127.0.0.1',
        PORT: STUDENT_PORT,
        API_INTERNAL_URL: API_URL,
        PUBLIC_API_URL: API_URL,
        PUBLIC_SITE_URL: STUDENT_URL
      }
    }
  ]
})
