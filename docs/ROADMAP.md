# 5fish Capacitor App — Feature Roadmap

Reference screenshots are in `../../screenshots/android/` (121 images from the Android app test suite).
See `android-app-catalog.md` for the full Android feature catalog.

---

## Current State (as of 2026-04-07)

### What's built and working

| Feature                                                                                         | Notes                                      |
| ----------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Home screen — search bar, recently played, region browsing                                      | `pages/index.vue`                          |
| Search — languages, locations, programs (Orama client-side)                                     | `index.vue` + `useGapSearch`               |
| Location page — country → language list                                                         | `pages/location/[locationId].vue`          |
| Language info page — program list, pin/unpin                                                    | `pages/language/[languageId].vue`          |
| Program detail — track list, play, download all, share                                          | `pages/program/[programId].vue`            |
| Audio playback — stream or local file, background, lock screen                                  | `useNowPlaying.ts` + `@capgo/native-audio` |
| Auto-advance to next track                                                                      | `useNowPlaying.ts`                         |
| Seek ±10s, skip next/previous                                                                   | `useNowPlaying.ts`                         |
| Track download (per track + download all)                                                       | `useTrackDownload.ts`                      |
| Play from downloaded local file                                                                 | `useNowPlaying.ts`                         |
| Library — recent, downloaded programs, pinned languages                                         | `pages/library.vue` + `useLibrary.ts`      |
| Download manager page                                                                           | `pages/downloads.vue`                      |
| Settings — audio quality, wifi-only downloads                                                   | `pages/settings.vue` + `useSettings.ts`    |
| About page — version, API diagnostics, network status, copy diagnostics                         | `pages/about.vue`                          |
| Bottom nav — Discover / My Library / More                                                       | `layouts/gap.vue`                          |
| More menu — full page with GRN branding, 10+ items                                              | `layouts/gap.vue` + `pages/more.vue`       |
| UI language switching                                                                           | `layouts/gap.vue`                          |
| Dark/light theme toggle                                                                         | `layouts/gap.vue`                          |
| Offline mode banner + graceful degradation                                                      | `OfflineBanner.client.vue`                 |
| Deep link plugin — `5fish://` URL scheme registered, routes to language/program/location/search | `plugins/deep-links.client.ts`             |
| Help / FAQ — 6 expandable questions                                                             | `pages/help.vue`                           |
| Contact us — GRN contact info                                                                   | `pages/contact.vue`                        |
| Send feedback — mailto form                                                                     | `pages/feedback.vue`                       |
| Share app — via `@capacitor/share`                                                              | `pages/more.vue`                           |
| QR code sharing — `qrcode` canvas render in dialog                                              | `pages/program/[programId].vue`            |
| Playback speed — 0.5×–2× via `NativeAudio.setRate()`                                            | `useNowPlaying.ts`                         |
| Programs grouped by type on language page (GRN Audio / Jesus Film / Scripture)                  | `pages/language/[languageId].vue`          |
| Search filter chips with counts                                                                 | `pages/index.vue`                          |
| Locale-aware home screen language chips                                                         | `pages/index.vue`                          |
| Program/track caching for instant load                                                          | `useProgramCache.ts`                       |

### What doesn't exist yet

Everything below. Ordered by impact on core user experience.

---

## Roadmap

### P0 — Critical UX (blocking basic parity)

#### 1. Persistent mini player ✅ IMPLEMENTED

**Android:** A slim strip (track title + program name + pause/stop buttons) appears above the bottom nav on ALL screens when audio is playing. Tapping expands to the program page. It's the primary way users control playback while browsing.
**Reference:** `screenshots/android/47-playback-persists-on-home.png`, `48-playback-persists-on-library.png`
**Gap:** Capacitor only shows player controls on the program detail page. Navigate away and the UI controls vanish (audio keeps playing but there's no way to pause/skip).
**Fix:** Add a `MiniPlayer` component to `layouts/gap.vue`, driven by `useNowPlaying`. Should sit above `v-bottom-navigation`, visible only when `currentTrack` is non-null.

#### 2. Home screen — locale-aware language chips ✅ IMPLEMENTED

**Android:** The home screen opens with "Your device's region is set to 🇺🇸 United States of America. Pick your language:" followed by language chips (English, English Group, English: USA, Spanish: Mexico, Spanish: Latin America) derived from the device locale and nearby languages. Below that: country buttons (USA, Australia, North America, Map) and "View all 7294 languages / View all 228 countries" links.
**Reference:** `screenshots/android/02-home-discover.png`, `11-home-region-chips.png`
**Gap:** The `Regions` component handles country browsing but doesn't have the language chip section. No locale-based suggestions.
**Fix:** Add a `NearbyLanguages` component to the home page that resolves device locale to a country and shows languages spoken there (using the languages index, filtering by `countryCode`).

#### 3. Track duration in track list ✅ IMPLEMENTED (duration shown; size deferred)

**Android:** Each track row shows: play icon, track name, duration (e.g. "4:19"), file size ("0.9 MB"), language name, and an overflow menu (⋮).
**Reference:** `screenshots/android/journey-11-audio-playing.png`, `28-program-detail-tracks.png`
**Gap:** Capacitor only shows track name and "Track N". Duration and size are available in the GraphQL `programTracks` query but not displayed.
**Fix:** Add `duration` and `trackSize` to the `programTracks` GraphQL query and render them in `ProgramTrackList.vue`.

---

### P1 — Important (needed for feature parity on core flows)

#### 4. Language info — grouped by content type + thumbnails ✅ IMPLEMENTED (grouping done; thumbnails on language page)

**Android:** Programs are grouped into sections: "GRN" (audio), "Jesus Film" (video with thumbnails), "Bible" (DBP). Each section has a header. Non-audio programs show their thumbnail prominently.
**Reference:** `screenshots/android/21-language-info-english-top.png`, `22-language-info-english-programs.png`
**Gap:** Capacitor shows a flat unsorted list of programs, all with the same icon.
**Fix:** Group programs by `orgId` or type field. Show section headers ("Audio Programs", "Jesus Film", etc.). Render thumbnail for video/Jesus Film entries.

#### 5. Language info — audio sample button ✅ IMPLEMENTED

**Status:** "Play sample" chip on language page + play button on search results. URL pattern `https://media.globalrecordings.net/GOKit_MP3/sample-{languageId}.mp3`. `sample` field added to search index.

#### 6. Program detail — expandable description + richer header ✅ IMPLEMENTED

**Android:** Description has a "READ MORE" expand/collapse. Header shows: languages spoken (e.g. "English; Sinhala; Tamil"), program type icon, total duration, total size.
**Reference:** `screenshots/android/journey-11-audio-playing.png`
**Gap:** Capacitor shows the full description (no truncation), no language list, and only shows `progtime` (not file size).
**Fix:** Truncate description to 3 lines with a "Read more" toggle. Add `langName` list. Add size computation from tracks.

#### 7. More menu — restructure to match Android ✅ IMPLEMENTED

**Android:** More screen has the GRN logo banner at top, then menu items with icons: Manage downloads, Import GRN programs, Share app, [divider], Settings, Help, Contact us, Send feedback, About.
**Reference:** `screenshots/android/journey-14-more-menu.png`, `72-more-menu-full.png`
**Gap:** Capacitor More is a bottom sheet with 5 items and no branding. Missing: Share app, Help, Contact us, Send feedback.
**Fix:** Convert More to a full page (not a bottom sheet), add GRN logo banner, restructure with the Android item order, add stub pages for missing items.

#### 8. Search — filter chips ✅ IMPLEMENTED

**Android:** After a search, filter chips appear: "Languages", "Countries", "Continents", etc. Tapping one filters results to that type.
**Reference:** `screenshots/android/10-search-filter-continents.png`
**Gap:** Capacitor search shows all result types mixed together with a type chip label but no filter controls.
**Fix:** Add filter chips above search results that toggle which datasource types are shown.

#### 9. Deep linking — full implementation ✅ IMPLEMENTED

**Android:** Handles `5fish://deeplink/LANGUAGE/{id}`, `/PROGRAM/{id}`, `/LOCATION/{id}`, `/SEARCH/{query}` and `https://fivefish.org/...` URLs.
**Reference:** `screenshots/android/98-deeplink-language.png`, `99-deeplink-program.png`
**Gap:** Plugin exists but only partially wired. No URL scheme registered in `capacitor.config.ts`.
**Fix:** Register `5fish` custom URL scheme in Capacitor config and iOS/Android manifests. Wire the deep-link plugin to navigate to the correct page based on the URL pattern.

#### 10. My Library — view matches Android structure ✅ IMPLEMENTED

**Status:** Programs/Languages tabs, grid view (3-col) default, sort by recently played/name, programs grouped by language, bulk multi-select delete, better empty state. Playing a program now also adds it to the language group (not just recently played).

---

### P2 — Nice to have (adds polish and reach)

#### 11. Track scripts / text viewer ✅ IMPLEMENTED

**Android:** Tapping a "Script" icon on a track opens a full-screen viewer showing the track text. Swipe left/right navigates between tracks.
**Reference:** `screenshots/android/61-track-list-with-script-icons.png`
**Status:** Script icon (`mdi-script-text`) shown on track rows when `scriptNo` is present. Script viewer page at `/script/[programId]` fetches script text from `scripts` GraphQL query. Prev/next navigation + track dropdown selector. Swipe left/right supported. Script text cached per `scriptNo` (many tracks share the same script).

#### 12. Share program (QR code + link) ✅ IMPLEMENTED

**Android:** The program overflow menu and share button generate a QR code image pointing to the program URL, plus a standard share sheet.
**Reference:** `screenshots/android/95-share-app-dialog.png`
**Gap:** Capacitor has a `shareProgram()` function that uses `@capacitor/share`, but no QR code generation.
**Fix:** Add `qrcode` library, render a QR code for `https://fivefish.org/program/{id}` in a bottom sheet before sharing.

#### 13. Help / FAQ ✅ IMPLEMENTED

**Android:** More → Help opens a hub with FAQ (expandable questions/answers) and a Tutorial (swipeable onboarding slides).
**Reference:** `screenshots/android/75-help-hub.png`
**Gap:** Not implemented.
**Fix:** Create `/help` page with a static FAQ list (expandable `v-expansion-panels`). Skip the tutorial slides for now.

#### 14. Contact us ✅ IMPLEMENTED

**Android:** More → Contact us shows regional GRN office contact details (varies by locale).
**Reference:** `screenshots/android/72-more-menu-full.png`
**Gap:** Not implemented.
**Fix:** Create `/contact` page with static GRN contact info, linking to `globalrecordings.net/contact`.

#### 15. Send feedback ✅ IMPLEMENTED

**Android:** More → Send feedback opens a form with a text area and optional screenshot, sends via email.
**Reference:** `screenshots/android/82-send-feedback-form.png`
**Gap:** Not implemented.
**Fix:** Create `/feedback` page. On Capacitor, use `@capacitor/email-composer` or `mailto:` link with subject/body prefilled.

#### 16. Share app ✅ IMPLEMENTED

**Android:** More → Share app shows a dialog with Bluetooth/nearby sharing and a store link.
**Gap:** Not implemented.
**Fix:** In the More menu, add "Share app" that calls `@capacitor/share` with the Play Store / App Store URL.

#### 17. Playback speed control ✅ IMPLEMENTED

**Android:** The expanded player has a speed button (0.5×, 0.75×, 1×, 1.25×, 1.5×, 2×).
**Gap:** `@capgo/native-audio` supports `setRate()`. Not exposed in the UI.
**Fix:** Add a speed chip to the mini player or program page player controls. Wire to `NativeAudio.setRate()`.

#### 18. About page — diagnostics ✅ IMPLEMENTED

**Android:** About page shows app version, API status (green/red dot for each backend), network type, and a "Copy diagnostics" button.
**Reference:** `screenshots/android/73-about-top.png`, `74-about-diagnostics.png`
**Gap:** Capacitor About page is minimal (version, platform, website).
**Fix:** Add API status pings for the GraphQL endpoint. Show network type via `@capacitor/network`.

---

### P1.5 — Major missing content types

#### 19. Jesus Film video playback — IMPLEMENTED (basic)

**Status:** Arclight API integrated. Language page shows "Browse Jesus Film Videos" action. Video player page (`/video/[mediaComponentId]`) streams HLS/MP4 from Mux via Arclight API. Quality selection available. Other videos listed.
**Composable:** `useJesusFilm.ts` — `getLanguageId()`, `getVideos()`, `getStreamingUrls()`, `getVideoUrl()`
**Pages:** `/jesusfilm/[languageId]` (video listing), `/video/[mediaComponentId]` (player)
**API:** Arclight v2 at `api.arclight.org`, API key `55f6e09eadeaf1.19492573`
**Done:** HLS.js polyfill for adaptive streaming on non-Safari browsers (auto-detected, falls back to native HLS support on Safari/iOS). Subtitle support — VTT tracks from Arclight API, 43+ languages, alphabetical picker with on/off toggle.
**Still needed:** Chromecast.

#### 20. Bible / Scripture viewer — IMPLEMENTED (basic)

**Status:** DBP v4 API integrated. Language page shows "Browse Bible Editions" action. Bible reader page (`/bible/[bibleAbbr]`) has book/chapter picker, verse text display, audio playback per chapter.
**Composable:** `useBible.ts` — `getBibles()`, `getFilesets()`, `getAudioChapter()`, `getTextChapter()`
**Pages:** `/bibles/[languageId]` (edition listing), `/bible/[bibleAbbr]` (reader)
**API:** DBP v4 at `4.dbt.io/api`, key `6be3cdbff4ef2d5beb0c0d328cc1d584`
**Still needed:** Bible search, bookmarking.
**Done:** Verse-level audio synchronization (DBL time codes → active verse highlighting with auto-scroll). Offline chapter download — download button in audio player, stores to `bible/{abbr}/{book}_{chapter}.mp3`, loads local file on revisit. Note: DBP does not provide verse timestamps.

### P3 — Future / Out of scope for initial release

| Feature                               | Reason to defer                                               |
| ------------------------------------- | ------------------------------------------------------------- |
| Google Cast / Chromecast              | Needs `@capacitor-community/google-cast`; niche use case      |
| Full-screen player mode               | Nice to have; mini player + program page covers the core need |
| Track picture slideshow (flipchart)   | Rarely used; complex timing implementation                    |
| Import audio from device storage      | ID3 tag parsing; niche use case (field workers with SD cards) |
| Download all audio for language (zip) | Server-side zip generation needed; can be added later         |
| GRN hotspot / local WiFi sharing      | Niche feature for field distribution; defer                   |
| App self-update                       | App store handles this; not needed                            |
| Voice search                          | Platform-specific complexity                                  |
| Google Maps country browser           | Adds Maps SDK dependency; region chips cover the use case     |

---

## Visual comparison notes (Android vs Capacitor)

| Screen              | Android                                                                           | Capacitor status                                                                     |
| ------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Home                | Locale language chips, country buttons, GRN welcome banner, search bar top        | ✅ Locale chips + region browsing; missing GRN welcome banner                        |
| Search              | Pill search bar inline, filter chips after search                                 | ✅ Filter chips with counts (Languages/Countries/Programs/All)                       |
| Language info       | Programs grouped by type (GRN/JF/Bible), rich header, pin button, Cast icon       | ✅ Programs grouped by type; "Browse Jesus Film / Bible" action cards                |
| Program detail      | Track rows show duration + size + language + overflow menu, description truncated | ✅ Duration shown, description truncated with expand, script icon; missing file size |
| Audio (mini player) | Strip above bottom nav with pause/stop — visible on ALL screens                   | ✅ Mini player above bottom nav on all screens                                       |
| Audio (expanded)    | Expanded drawer with large art, scrubber, speed control                           | ✅ Speed control on program page; no expanded drawer                                 |
| My Library          | Programs/Languages/Categories tabs, grid/list/text view, multi-select             | Tabs are Recent/Downloaded/Languages; missing grid view + multi-select               |
| More menu           | Full page with GRN banner, 8+ items                                               | ✅ Full page with GRN branding banner + 10 items                                     |
| Settings            | UI language, audio quality, image quality, network prefs, storage                 | Audio quality, wifi-only; missing image quality + storage info                       |
| About               | Version, API status indicators, diagnostics copy button                           | ✅ Full diagnostics with API status pings + network type                             |
| Jesus Film          | Videos via Arclight API, HLS streaming                                            | ✅ Arclight API integrated, HLS via Mux + HLS.js polyfill for non-Safari             |
| Bible               | DBP v4 audio + text reader                                                        | ✅ DBP + DBL integrated, audio + text reader, verse-sync (DBL), offline download     |
