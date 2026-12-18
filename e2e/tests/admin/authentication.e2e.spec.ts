import { expect } from '@playwright/test'

import { ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD } from '../../fixtures/constants'
import { test } from '../../fixtures/test'
import { expectAccessibleInBothThemes } from '../../helpers/a11y'
import { signInAsAdmin } from '../../helpers/admin-login'
import { expectUxUiCompliance, expectVisibleKeyboardFocus } from '../../helpers/ux-ui-audit'

test('creates the first admin and locks setup', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/setup/)
  await expect(page.getByText('PhDDZ Setup')).toBeVisible()

  await expectAccessibleInBothThemes(page, '/setup')
  await expectUxUiCompliance(page, 'admin /setup')
  await expectVisibleKeyboardFocus(page, 'admin /setup')

  await page.getByLabel('Name').fill(ADMIN_NAME)
  await page.getByLabel('Email').fill(ADMIN_EMAIL)
  await page.getByLabel('Password', { exact: true }).fill(ADMIN_PASSWORD)
  await page.getByLabel('Confirm Password').fill(ADMIN_PASSWORD)
  await page.getByRole('button', { name: 'Create Admin Account' }).click()

  await expect(page).toHaveURL(/\/exams/)
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()

  // Setup route must stay permanently locked after first admin exists
  await page.goto('/setup')
  await expect(page).toHaveURL(/\/exams/)
})

test('signs out and keeps setup locked', async ({ page, adminRequest: _admin }) => {
  await signInAsAdmin(page)

  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login/)

  await expectAccessibleInBothThemes(page, '/login')
  await expectUxUiCompliance(page, 'admin /login')
  await expectVisibleKeyboardFocus(page, 'admin /login')

  // Visiting /setup while signed out after setup completes must redirect to /login
  await page.goto('/setup')
  await expect(page).toHaveURL(/\/login/)
})
