import process from 'node:process'

import { defineConfig, devices, type PlaywrightTestConfig } from '@playwright/test'

import { ADMIN_PORT, API_PORT } from './e2e/fixtures/constants'

export default defineConfig({
  testDir: './e2e/tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  failOnFlakyTests: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${ADMIN_PORT}`,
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
      use: {
        ...devices['Pixel 5'],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true
      }
    }
  ],
  webServer: frontendServers(API_PORT, ADMIN_PORT)
})

export function frontendServers(
  apiPort: string,
  adminPort: string
): Extract<PlaywrightTestConfig['webServer'], unknown[]> {
  const apiUrl = `http://127.0.0.1:${apiPort}`
  const adminUrl = `http://127.0.0.1:${adminPort}`
  // Each disposable API gets a fresh Nitro process, including its in-memory sitemap cache.
  return [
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
    }
  ]
}
