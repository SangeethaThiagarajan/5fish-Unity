# 5fish Android — Maestro Test Suite

Reference test suite for the **Android app** (`net.globalrecordings.fivefishv2`). Primary purpose: generate screenshots of every key screen to use as a visual target when building the Capacitor app.

## Prerequisites

- Maestro CLI installed: `curl -Ls "https://get.maestro.mobile.dev" | bash`
- Android device or emulator connected via ADB
- 5fish Android APK installed (`net.globalrecordings.fivefishv2`)

## Running all tests

```bash
# From repo root
maestro test .5fish/maestro/android/

# Single test
maestro test .5fish/maestro/android/01-launch-and-home.yaml

# With output to a specific screenshots folder
maestro test .5fish/maestro/android/ --output .5fish/maestro/android/screenshots/
```

Screenshots land in `.5fish/maestro/android/screenshots/android/` by default (relative to where Maestro runs).

## Test files

| File | Screens Captured |
|------|-----------------|
| `01-launch-and-home.yaml` | Splash, permissions, home/Discover tab, bottom nav |
| `02-search.yaml` | Search empty state, results for English/Australia/Good News, filter chips |
| `03-browse-countries.yaml` | Region chips, countries list (Africa), languages in country, map view |
| `04-language-info.yaml` | Language info page (Mandarin + Hausa): names, programs list, audio sample |
| `05-program-detail.yaml` | Program header, track list, download icons, share dialog |
| `06-audio-playback.yaml` | Mini player, expanded player, full-screen player, playback controls, persists on navigation |
| `07-track-download.yaml` | Download button, progress indicator, complete state, Download All |
| `08-track-script.yaml` | Track script viewer, swipe between track scripts, track detail |
| `09-my-library.yaml` | Empty state, grid/list/text views, sort options, pinned items, multi-select batch actions |
| `10-download-manager.yaml` | Download manager list, item controls (pause/cancel/delete) |
| `11-settings.yaml` | All settings: UI language, audio quality, download networks, storage, image quality |
| `12-about-help-contact.yaml` | About + diagnostics, Help hub, FAQ (expanded), Tutorial slides, Contact, Send Feedback |
| `13-video-content.yaml` | GRN video detail, Jesus Film detail + format selector |
| `14-bible-viewer.yaml` | Bible reader, chapter picker (books + chapters), bible copyright info, bible downloads |
| `15-share-and-qr.yaml` | Share app dialog, QR code for program, program share sheet |
| `16-deep-links.yaml` | Deep links: language, program, search, location via `5fish://` scheme |
| `17-full-user-journey.yaml` | End-to-end: Home → Region → Country → Language → Program → Play → Download → Library |

## Screenshot numbering

Screenshots are prefixed `01-`–`116-` (individual tests) and `journey-01-`–`journey-15-` (full journey test). Total: ~130 reference screenshots covering all major app states.

## Mapping to Capacitor app

Use the screenshots to validate the Capacitor app matches the Android app for:

| Android Screen | Capacitor Route | Status |
|----------------|-----------------|--------|
| IntroV2Activity (Home) | `/` | ✅ Implemented |
| SearchActivity | `/` (search box) | ✅ Implemented |
| FindCountryActivity | `/location/[id]` | ✅ Implemented |
| FindLanguageActivity | `/location/[id]` (countries) | ✅ Implemented |
| LanguageInfoActivity | `/language/[id]` | ✅ Implemented |
| ProgramDetailActivity | `/program/[id]` | ✅ Implemented |
| PlaybackService (mini player) | useNowPlaying composable | ✅ Implemented |
| MyLibraryActivity | `/library` | ⚠️ Basic only |
| DownloadManagerActivity | `/downloads` | ⚠️ Basic only |
| SettingsActivity | `/settings` | ⚠️ Basic only |
| TrackScriptActivity | — | ❌ Not implemented |
| GrnVideoDetailActivity | — | ❌ Not implemented |
| JFVideoDetailActivity | — | ❌ Not implemented |
| DbpViewerActivity | — | ❌ Not implemented |
| MapCountriesActivity | — | ❌ Not implemented |
| HelpActivity / HelpFAQActivity | `/about` | ❌ Not implemented |
| DeepLinkHandlerActivity | `/plugins/deep-links.client.ts` | ⚠️ Partial |
