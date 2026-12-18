import { expect } from '@playwright/test'

import { test } from '../../fixtures/test'
import { expectAccessible } from '../../helpers/a11y'
import { expectUxUiCompliance } from '../../helpers/ux-ui-audit'

test('persists unique university aliases across reloads', async ({ adminPage: page }) => {
  await page.goto('/exams')
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
  await page.getByRole('link', { name: 'Categories' }).click()
  await expect(page).toHaveURL(/\/categories/)
  await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible()

  // Add university, rename and attach search aliases via Edit drawer
  await page.getByPlaceholder(/Add university/i).fill('USTHB')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByText('USTHB', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Edit USTHB' }).click()
  const editDrawer = page.getByRole('dialog', { name: 'Edit University' })
  await expect(editDrawer).toBeVisible()
  await expect(editDrawer).toHaveAttribute('data-side', 'right')

  await editDrawer.getByLabel('Name').fill('USTHB Algiers')
  const aliasInput = editDrawer.getByLabel('Search aliases')
  await aliasInput.fill('Bab Ezzouar, bab ezzouar, Houari Boumediene')
  await aliasInput.press('Enter')

  await expect(editDrawer.getByText('2 aliases')).toBeVisible()
  await expect(
    editDrawer.getByText('USTHB Algiers · Bab Ezzouar · Houari Boumediene')
  ).toBeVisible()
  await expectAccessible(page, '/categories Edit University drawer')
  await expectUxUiCompliance(page, 'admin /categories Edit University drawer')

  await editDrawer.getByRole('button', { name: 'Save changes' }).click()
  await expect(editDrawer).toBeHidden()
  await expect(page.getByText('USTHB Algiers', { exact: true })).toBeVisible()
  await expect(page.getByText('Bab Ezzouar', { exact: true })).toBeVisible()
  await expect(page.getByText('Houari Boumediene', { exact: true })).toBeVisible()

  // Reload and remove one alias to verify persistence
  await page.reload()
  await expect(page.getByText('Bab Ezzouar', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Edit USTHB Algiers' }).click()
  const reloadDrawer = page.getByRole('dialog', { name: 'Edit University' })
  await reloadDrawer.getByRole('button', { name: 'Remove alias Houari Boumediene' }).click()
  await expect(reloadDrawer.getByText('1 alias')).toBeVisible()
  await reloadDrawer.getByRole('button', { name: 'Save changes' }).click()
  await expect(reloadDrawer).toBeHidden()
  await expect(page.getByText('Houari Boumediene', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Bab Ezzouar', { exact: true })).toBeVisible()
})

test('adds specialties and switches the category theme', async ({ adminPage: page }) => {
  await page.goto('/exams')
  await expect(page.getByRole('heading', { name: 'PhD Exams' })).toBeVisible()
  await page.getByRole('link', { name: 'Categories' }).click()
  await expect(page).toHaveURL(/\/categories/)
  await expect(page.getByRole('heading', { name: 'Categories' })).toBeVisible()

  // Add specialty
  await page.getByRole('tab', { name: /Specialties/i }).click()
  await page.getByPlaceholder(/Add PhD specialty/i).fill('Artificial Intelligence')
  await page.getByRole('button', { name: 'Add' }).click()
  await expect(page.getByText('Artificial Intelligence', { exact: true })).toBeVisible()

  // Toggle dark mode via real sidebar footer button and verify WCAG in both themes
  const darkToggle = page.getByRole('button', { name: 'Switch to dark mode' })
  await darkToggle.click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await expectAccessible(page, '/categories (dark mode via toggle)')

  await page.getByRole('button', { name: 'Switch to light mode' }).click()
  await expect(page.locator('html')).not.toHaveClass(/dark/)
  await expectAccessible(page, '/categories (light mode via toggle)')
  await expectUxUiCompliance(page, 'admin /categories', { requireActiveNav: true })
})
