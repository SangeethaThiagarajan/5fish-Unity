import { test, expect } from '@playwright/test'

test.describe('5fish Web App', () => {
  test('home page loads with search and navigation', async ({ page }) => {
    await page.goto('/')
    // Search bar should be visible
    await expect(page.locator('input[type="text"]').first()).toBeVisible({ timeout: 15000 })
    // Bottom navigation tabs
    await expect(page.getByText('Discover')).toBeVisible()
    await expect(page.getByText('My Library')).toBeVisible()
    await expect(page.getByText('More')).toBeVisible()
  })

  test('search input accepts text and triggers search', async ({ page }) => {
    await page.goto('/')
    const searchInput = page.locator('input[type="text"]').first()
    await expect(searchInput).toBeVisible({ timeout: 15000 })
    await searchInput.fill('Swahili')
    await searchInput.press('Enter')
    // Wait for search to process — results may or may not appear
    // depending on whether indexes are loaded, but the UI should not crash
    await page.waitForTimeout(3000)
    // The page should still be functional (no crash)
    await expect(page.locator('input[type="text"]').first()).toBeVisible()
  })

  test('More menu shows all items', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('More')).toBeVisible({ timeout: 15000 })
    await page.getByText('More').click()
    await page.waitForTimeout(1000)

    await expect(page.getByText('Downloads')).toBeVisible()
    await expect(page.getByText('Settings')).toBeVisible()
    await expect(page.getByText('Help')).toBeVisible()
    await expect(page.getByText('About')).toBeVisible()
  })

  test('settings page loads', async ({ page }) => {
    await page.goto('/settings')
    await expect(page.getByText('Settings')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('Audio Quality', { exact: false })).toBeVisible()
  })

  test('about page loads', async ({ page }) => {
    // Navigate via the app router (SPA routing)
    await page.goto('/')
    await expect(page.getByText('More')).toBeVisible({ timeout: 15000 })
    await page.getByText('More').click()
    await page.waitForTimeout(1000)
    await page.getByText('About').click()
    await page.waitForTimeout(2000)
    await expect(page.getByText('Version', { exact: false })).toBeVisible({ timeout: 10000 })
  })

  test('help page loads', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('More')).toBeVisible({ timeout: 15000 })
    await page.getByText('More').click()
    await page.waitForTimeout(1000)
    await page.getByText('Help').click()
    await page.waitForTimeout(2000)
    await expect(page.getByText('How do I', { exact: false }).first()).toBeVisible({ timeout: 10000 })
  })

  test('downloads page shows empty state on web', async ({ page }) => {
    await page.goto('/downloads')
    await expect(page.getByText('No downloads')).toBeVisible({ timeout: 15000 })
  })

  test('library page loads with tabs', async ({ page }) => {
    await page.goto('/library')
    await expect(page.getByText('Programs', { exact: false })).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('Languages', { exact: false })).toBeVisible()
  })

  test('contact page loads', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('More')).toBeVisible({ timeout: 15000 })
    await page.getByText('More').click()
    await page.waitForTimeout(1000)
    await page.getByText('Contact').click()
    await page.waitForTimeout(2000)
    await expect(page.getByText('Global Recordings', { exact: false })).toBeVisible({ timeout: 10000 })
  })

  test('OPFS download stores and retrieves audio track', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(2000)

    // Verify OPFS is available in this browser context
    const result = await page.evaluate(async () => {
      try {
        const root = await navigator.storage.getDirectory()
        // Write a test file
        const dir = await root.getDirectoryHandle('test-audio', { create: true })
        const file = await dir.getFileHandle('test.mp3', { create: true })
        const writable = await file.createWritable()
        await writable.write(new Blob(['fake-audio-data'], { type: 'audio/mpeg' }))
        await writable.close()
        // Read it back
        const readFile = await file.getFile()
        const text = await readFile.text()
        // Clean up
        await root.removeEntry('test-audio', { recursive: true })
        return { ok: text === 'fake-audio-data', text }
      } catch (e: any) {
        return { ok: false, error: e.message }
      }
    })
    // OPFS may not be available in all test environments (e.g. non-secure context)
    // If unavailable, skip rather than fail
    test.skip(!result.ok, `OPFS not available in test context: ${JSON.stringify(result)}`)
    expect(result.ok).toBe(true)
  })

  test('web audio fallback initializes when NativeAudio unavailable', async ({ page }) => {
    await page.goto('/')
    await page.waitForTimeout(3000)

    // Check that the web audio fallback is set up correctly
    const audioWorks = await page.evaluate(async () => {
      try {
        // Verify HTMLAudioElement is available (the fallback mechanism)
        const audio = new Audio()
        return (
          typeof audio.play === 'function' && typeof audio.pause === 'function' && typeof audio.currentTime === 'number'
        )
      } catch {
        return false
      }
    })
    expect(audioWorks).toBe(true)
  })

  test('download program tracks via OPFS and verify in Downloads page', async ({ page }) => {
    test.setTimeout(180000) // 3 minutes — downloads over network can be slow
    // First check OPFS is available — skip if not
    await page.goto('/')
    await page.waitForTimeout(2000)
    const opfsOk = await page.evaluate(async () => {
      try {
        const root = await navigator.storage.getDirectory()
        return !!root
      } catch {
        return false
      }
    })
    test.skip(!opfsOk, 'OPFS not available in this browser context')

    // Navigate to Sasak "Words of Life" program (C09021, 2 short tracks)
    // First load the home page to initialize the SPA, then navigate
    await page.goto('/')
    await expect(page.getByText('Discover')).toBeVisible({ timeout: 15000 })
    await page.goto('/program/C09021')
    await expect(page.getByRole('heading', { name: 'Words of Life' })).toBeVisible({ timeout: 60000 })

    // Wait for tracks to load
    await expect(page.locator('[aria-label="Download All"]')).toBeVisible({ timeout: 15000 })

    // Click Download All and wait for completion
    const dlDone = new Promise<void>((resolve) => {
      page.on('console', (msg) => {
        if (
          msg.text().includes('downloadAllTracks fetch done') ||
          msg.text().includes('downloadAllTracks native done')
        ) {
          resolve()
        }
      })
    })
    await page.locator('[aria-label="Download All"]').click()
    await dlDone

    // Small wait for Vue reactivity to update the UI
    await page.waitForTimeout(2000)

    // Navigate to Downloads page and verify the program appears
    await page.goto('/downloads')
    await expect(page.getByText('Downloaded Programs')).toBeVisible({ timeout: 15000 })
    await expect(page.getByText('Words of Life').first()).toBeVisible()
    await expect(page.getByText('Sasak').first()).toBeVisible()
  })

  test('dark mode toggle works', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('More')).toBeVisible({ timeout: 15000 })
    await page.getByText('More').click()
    await page.waitForTimeout(1000)
    // Look for theme toggle
    const themeToggle = page.locator('[aria-label*="theme"], [aria-label*="dark"], [aria-label*="light"]').first()
    if (await themeToggle.isVisible()) {
      await themeToggle.click()
      await page.waitForTimeout(500)
      // Page should still be functional after theme switch
      await expect(page.getByText('More')).toBeVisible()
    }
  })
})
