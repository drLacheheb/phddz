import process from 'node:process'

import { defineConfig, devices } from '@playwright/test'

import base, { frontendServers } from '../../playwright.config'

const specs = process.env.PDF_BENCH ? /.*\.bench\.ts/ : /.*\.spec\.ts/

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: process.env.PDF_PRODUCTION ? /(?:rendering|production)\.spec\.ts$/ : specs,
  outputDir: './test-results',
  webServer: process.env.PDF_PRODUCTION ? undefined : frontendServers('4102', '4175', '4324'),
  projects: [
    // Headless Chromium normally hides scrollbars, masking shifts on desktop.
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] }
      }
    },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['iPhone 13'] }
  ]
})
