import { expect, type Page } from '@playwright/test'

import { ADMIN_EMAIL, ADMIN_PASSWORD } from '../fixtures/constants'

export async function signInAsAdmin(page: Page) {
  await page.goto('/login')
  await expect(page.getByLabel('Email')).toBeVisible()
  await page.getByLabel('Email').fill(ADMIN_EMAIL)
  await page.getByLabel('Password').fill(ADMIN_PASSWORD)
  await page.getByRole('button', { name: 'Sign In' }).click()
  await expect(page).toHaveURL(/\/exams/)
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
}
