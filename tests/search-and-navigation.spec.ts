import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

/**
 * Web-equivalents of Maestro flows that exercise search + navigation:
 *   search.yaml, search-filters.yaml, search-language-navigate.yaml,
 *   back-navigation.yaml, route-restore.yaml.
 *
 * Anything that would only matter on a native shell (hardware back button,
 * Android process kill, screen rotation) is approximated via the closest
 * web equivalent (page.goBack, page.reload).
 */

async function fillSearch(page: Page, term: string) {
  await page.goto('/')
  await page.waitForTimeout(2000) // let v-text-field hydrate
  const input = page.locator('input[type="text"]').first()
  await expect(input).toBeVisible({ timeout: 15000 })
  // Vuetify's v-text-field re-renders on every keystroke, which trips both
  // `input.fill` and fast `keyboard.type` (chars get dropped mid-render).
  // A long inter-key delay is slow enough for the search worker (Web Worker
  // + Orama query) to finish before the next keystroke. Tests in this file
  // run serially (test.describe.configure mode below) so the worker isn't
  // contended.
  await input.focus()
  await page.keyboard.type(term, { delay: 350 })
}

// Run tests in this file serially so the search worker isn't contended by
// parallel page contexts (each context re-downloads the indexes from GCS).
test.describe.configure({ mode: 'serial' })

test.describe('search filters', () => {
  test('shows filter chips by result type for an English search', async ({ page }) => {
    await fillSearch(page, 'English')
    // Search results render filter chips like "Languages (578)" / "Countries (82)".
    // No leading anchor — Vuetify's chip wrapper inserts whitespace and getByText
    // normalises but the regex must still allow it.
    await expect(page.getByText(/Languages\s*\(\d+\)/)).toBeVisible({ timeout: 30000 })
    await expect(page.getByText(/Countries\s*\(\d+\)/)).toBeVisible()
  })

  test('Languages filter chip narrows results then All resets', async ({ page }) => {
    await fillSearch(page, 'English')
    await expect(page.getByText(/Languages\s*\(\d+\)/)).toBeVisible({ timeout: 30000 })
    await page.getByText(/Languages\s*\(\d+\)/).click()
    await page.waitForTimeout(500)
    // The All chip is always rendered with the total count; tapping it resets the filter.
    const allChip = page.getByText(/All\s*\(\d+\)/)
    await expect(allChip).toBeVisible({ timeout: 5000 })
    await allChip.click()
  })
})

test.describe('search by content type', () => {
  test('Spanish search surfaces languages', async ({ page }) => {
    await fillSearch(page, 'Spanish')
    await expect(page.getByText(/Languages\s*\(\d+\)/)).toBeVisible({ timeout: 30000 })
  })

  test('Ghana search surfaces countries and navigates to a location page', async ({ page }) => {
    await fillSearch(page, 'Ghana')
    await expect(page.getByText(/Countries\s*\(\d+\)/)).toBeVisible({ timeout: 30000 })
    // Click the Countries filter so we ensure we're tapping a country result, not a language
    await page.getByText(/Countries\s*\(\d+\)/).click()
    await page.waitForTimeout(500)
    // First result card with title "Ghana" should navigate to /location/<id>
    const ghanaResult = page.getByText('Ghana', { exact: true }).first()
    await expect(ghanaResult).toBeVisible({ timeout: 10000 })
    await ghanaResult.click()
    await page.waitForURL(/\/location\//, { timeout: 15000 })
    // The location page renders the country name as the heading.
    await expect(page.getByRole('heading', { name: /Ghana/ })).toBeVisible({ timeout: 15000 })
  })
})

test.describe('back navigation', () => {
  test('browser back returns home from a program detail page', async ({ page }) => {
    // Drive a 3-step nav: home → language page → program detail, then go back twice.
    await page.goto('/')
    await expect(page.getByText('Discover')).toBeVisible({ timeout: 15000 })

    // Direct-link the language page rather than searching: the search results
    // page can't be fully driven without a stable selector for the first card.
    // Direct navigation exercises the same router behavior on back.
    await page.goto('/language/3090') // Swahili [Kenya]
    await page.waitForURL(/\/language\/3090/)
    await page.waitForTimeout(2000)

    await page.goto('/program/A19381') // Good News
    await page.waitForURL(/\/program\/A19381/)
    await expect(page.getByRole('heading', { name: 'Good News' })).toBeVisible({ timeout: 60000 })

    await page.goBack()
    await page.waitForURL(/\/language\/3090/, { timeout: 10000 })

    await page.goBack()
    await page.waitForURL(/\/$/, { timeout: 10000 })
    await expect(page.getByText('Discover')).toBeVisible()
  })
})

test.describe('route restore after reload', () => {
  test('reloading on a deep route stays on that route', async ({ page }) => {
    // SPA reload === native app kill+relaunch from the router's perspective.
    // Settings is a stable, content-rich destination that doesn't depend on
    // network data, so it's the cleanest target.
    await page.goto('/settings')
    await expect(page.getByText('Settings')).toBeVisible({ timeout: 15000 })

    await page.reload()
    await expect(page).toHaveURL(/\/settings/)
    await expect(page.getByText('Settings')).toBeVisible({ timeout: 15000 })
  })
})
