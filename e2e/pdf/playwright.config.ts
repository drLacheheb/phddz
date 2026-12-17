import process from 'node:process'

import { defineConfig, devices } from '@playwright/test'

import base, { testServers } from '../../playwright.config'

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: process.env.PDF_BENCH ? /.*\.bench\.ts/ : /.*\.spec\.ts/,
  outputDir: './test-results',
  webServer: process.env.PDF_PRODUCTION ? undefined : testServers('pdf', '4102', '4175', '4324'),
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['iPhone 13'] }
  ]
})
