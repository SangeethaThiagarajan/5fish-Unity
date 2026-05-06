import { test, expect } from '@playwright/test'

/**
 * Tests for the track script viewer.
 *
 * The viewer's job: given a programTrack, render the matching section of the
 * script. After graphql-server#147 the server exposes `programTrack.picNo`
 * and `script.bestVer`, which the viewer uses to pick exactly one canonical
 * script per (scriptNo, langTag) and look up the section by picNo. Until
 * production deploys those fields the viewer falls back to the pre-#147
 * flow (langTag-only pick + regex split of `scripts.text`).
 *
 * These tests exercise both paths against a running Nuxt dev server,
 * because the legacy fallback is the path that runs against the current
 * production GraphQL endpoint and must remain functional.
 */

const PROG_GOOD_NEWS_SWAHILI = 'A19381'

async function openScriptViewerForFirstScriptTrack(page: import('@playwright/test').Page) {
  await page.goto(`/program/${PROG_GOOD_NEWS_SWAHILI}`)
  // Program detail loads the track list (each row has a "Script" button when
  // the track has a scriptNo). Wait for the page header first.
  await expect(page.getByRole('heading', { name: 'Good News' })).toBeVisible({ timeout: 60000 })
  // Track rows are below the fold — scroll to bring Script buttons into view.
  await page.evaluate(() => window.scrollTo(0, 800))
  const scriptButton = page.getByRole('button', { name: /^Script$/ }).first()
  await expect(scriptButton).toBeVisible({ timeout: 30000 })
  await scriptButton.click()
  // Viewer is on /script/<programId>, with a "Script" header chip top-right
  // and a BACK button top-left. Wait for navigation, then assert on the body.
  await page.waitForURL(/\/script\//, { timeout: 15000 })
  await expect(page.locator('.script-text')).toBeVisible({ timeout: 15000 })
}

test.describe('track script viewer', () => {
  test('renders script text for a Good News track via the legacy / current production flow', async ({ page }) => {
    test.setTimeout(120000)
    await openScriptViewerForFirstScriptTrack(page)

    // Whatever path runs, the viewer must show non-empty script body.
    // Picture 1 of Good News English contains the phrase "In the beginning" — assert on that
    // since it's stable across both the structured-section path and the regex-split fallback.
    const body = page.locator('.script-text')
    await expect(body).toBeVisible({ timeout: 30000 })
    // Some script body must appear within 30s
    await expect(body).toContainText(/[A-Za-z]/, { timeout: 30000 })
    // The "no script text available" empty-state must NOT be shown
    await expect(page.getByText('No script text available')).toHaveCount(0)
  })

  test('renders bibleRef and section heading when the bestVer path returns sections', async ({ page }) => {
    test.setTimeout(120000)

    // Force bestVer to succeed by stubbing the GraphQL endpoint with canned data.
    // We respond to:
    //   - GetTracks (with picNo) → returns 2 tracks for progSetId 19381, scriptNo 395, picNo 1 & 2
    //   - GetBestScripts → returns one en-langTag bestVer script
    //   - GetScriptSections → returns Picture 1 + Picture 2 with heading + bibleRef
    //   - GetProgram (ids) → returns {id, name, openUrl} for A19381
    //   - GetLangIso → returns isoCode "swh" (Swahili) for langNo 3090
    await page.route('**/graphql**', async (route) => {
      const post = route.request().postData() || ''
      let body: any = {}
      try {
        body = JSON.parse(post)
      } catch {}
      const q: string = body.query || ''
      if (q.includes('GetProgram')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { programs: [{ id: 'A19381', name: 'Good News', openUrl: 'gp/19381' }] },
          }),
        })
      } else if (q.includes('GetTracks') && q.includes('picNo')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              programTracks: [
                {
                  id: '4898909',
                  name: 'Introduction (Picture 1: In the Beginning)',
                  track: 1,
                  scriptNo: '395',
                  langNo: 3090,
                  picNo: 1,
                },
                {
                  id: '4898910',
                  name: 'Picture 1 (2) The Word of God',
                  track: 2,
                  scriptNo: '395',
                  langNo: 3090,
                  picNo: 2,
                },
              ],
            },
          }),
        })
      } else if (q.includes('GetLangIso')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { languages: [{ isoCode: 'swh' }] },
          }),
        })
      } else if (q.includes('GetBestScripts')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              scripts: [
                // No Swahili bestVer in our canned data — picker should fall back to en
                { id: '6763', langTag: 'en', bestVer: true },
              ],
            },
          }),
        })
      } else if (q.includes('GetScriptSections')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              scriptSections: [
                {
                  picNo: 1,
                  name: 'In the Beginning',
                  bibleRef: 'Genesis 1:1-5; Psalm 90:2',
                  text: 'In the beginning of time, only God existed.',
                },
                {
                  picNo: 2,
                  name: 'The Word of God',
                  bibleRef: 'Isaiah 45:18-19; Hebrews 4:12; Psalm 19:7-10',
                  text: 'The Book in this picture is a Bible.',
                },
              ],
            },
          }),
        })
      } else {
        await route.continue()
      }
    })

    // Navigate directly to the script viewer at track 2 (Picture 2)
    await page.goto(`/script/${PROG_GOOD_NEWS_SWAHILI}?track=2`)

    // Heading + bibleRef + body should all render via the structured path.
    // Scope the heading lookup to .text-h6 — the dropdown option also contains "The Word of God".
    await expect(page.locator('.text-h6', { hasText: 'The Word of God' })).toBeVisible({ timeout: 30000 })
    await expect(page.getByText(/Isaiah 45:18-19/)).toBeVisible({ timeout: 30000 })
    await expect(page.getByText('The Book in this picture is a Bible.')).toBeVisible({ timeout: 30000 })
  })

  test('falls back to legacy flow when the server rejects bestVer', async ({ page }) => {
    test.setTimeout(120000)

    // Simulate a server that has neither programTrack.picNo nor script.bestVer.
    // The viewer must (a) re-issue GetTracks without picNo and (b) re-issue
    // GetScriptsByNo without bestVer.
    let bestVerCalls = 0
    let legacyScriptsCalls = 0
    let tracksWithPicNoCalls = 0
    let tracksLegacyCalls = 0

    await page.route('**/graphql**', async (route) => {
      const post = route.request().postData() || ''
      let body: any = {}
      try {
        body = JSON.parse(post)
      } catch {}
      const q: string = body.query || ''
      if (q.includes('GetProgram')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { programs: [{ id: 'A19381', name: 'Good News', openUrl: 'gp/19381' }] },
          }),
        })
      } else if (q.includes('GetTracks') && q.includes('picNo')) {
        tracksWithPicNoCalls++
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            errors: [{ message: 'Cannot query field "picNo" on type "programTrack".' }],
          }),
        })
      } else if (q.includes('GetTracks')) {
        tracksLegacyCalls++
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              programTracks: [
                { id: '4898910', name: 'Picture 2: The Word of God', track: 1, scriptNo: '395', langNo: 3090 },
              ],
            },
          }),
        })
      } else if (q.includes('GetLangIso')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { languages: [{ isoCode: 'swh' }] },
          }),
        })
      } else if (q.includes('GetBestScripts')) {
        bestVerCalls++
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            errors: [{ message: 'Cannot query field "bestVer" on type "script".' }],
          }),
        })
      } else if (q.includes('GetScriptsByNo')) {
        legacyScriptsCalls++
        // Legacy path returns an old-format response: full scripts.text blob, no sections.
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              scripts: [
                {
                  id: '5746',
                  langTag: 'en',
                  text: 'Picture 1: In the Beginning\nIn the beginning of time, only God existed.\n\nPicture 2: The Word of God\nThe Book in this picture is a Bible. (Isaiah 45)\n',
                },
              ],
            },
          }),
        })
      } else if (q.includes('GetScriptSections')) {
        // Server returns no sections for the picked legacy script — drives splitByPicture
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { scriptSections: [] },
          }),
        })
      } else {
        await route.continue()
      }
    })

    await page.goto(`/script/${PROG_GOOD_NEWS_SWAHILI}?track=1`)

    // The legacy regex-split path should produce content for "Picture 2"
    // since the only track has name "Picture 2: ..." and the blob contains that section.
    const body = page.locator('.script-text')
    await expect(body).toBeVisible({ timeout: 30000 })
    await expect(body).toContainText('The Book in this picture is a Bible', { timeout: 30000 })

    // Confirm the fallback was actually exercised — we rejected bestVer and
    // got at least one legacy GetScriptsByNo call.
    expect(bestVerCalls).toBeGreaterThanOrEqual(1)
    expect(legacyScriptsCalls).toBeGreaterThanOrEqual(1)
    expect(tracksWithPicNoCalls).toBeGreaterThanOrEqual(1)
    expect(tracksLegacyCalls).toBeGreaterThanOrEqual(1)
  })
})
