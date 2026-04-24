# 5fish Unity

Capacitor-packaged Nuxt app for 5fish, built on the GAP framework.

## Structure

- `app/`, `pages/`, `components/`, `composables/` — Nuxt 4 application code
- `gap/` — the GAP framework, pulled in as a git submodule. `nuxt.config.ts` extends from here.
- `android/`, `ios/` — native Capacitor projects
- `maestro/` — real-device end-to-end test flows (Capacitor build)
- `tests/` — Playwright tests against the PWA build
- `openspec/` — behavioural specifications for the POC
- `docs/` — roadmap and Android feature catalog
- `scripts/` — build-time helpers (index/thumbnail bundling, native-audio/downloader patches)

## Setup

```bash
git clone --recurse-submodules <this repo>
# or, if you already cloned:
git submodule update --init --recursive

npm install
```

The `preinstall` script runs `npm install` inside the `gap/` submodule first, then the root install runs.

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server (web/PWA target) |
| `npm run build` | Production web build |
| `npm run build:mobile` | Static site for Capacitor (`NUXT_MOBILE=true`) |
| `npm run mobile` | `build:mobile` + `cap sync` — ready to open in Android Studio / Xcode |
| `npm run bundle-indexes` | Download Orama search indexes from GCS for offline use |
| `npm run bundle-thumbnails` | Download thumbnail images referenced by the bundled indexes |
| `npm run search:build` | Rebuild the cloud-side search indexes |
| `npm run cap:android` | Open the Android project in Android Studio |
| `npm run cap:ios` | Open the iOS project in Xcode |
| `npm run test:android` | Run all Maestro flows against the connected Android device/emulator |
| `npm run test:ios` | Run all Maestro flows against the connected iOS simulator |
| `npm run test:e2e` | Playwright PWA tests |

## Notes

- The `gap/` submodule currently points at the `feature-capacitor-test` branch of `grn-application-platform/framework`. Move to `dev` once the Capacitor-support changes there are merged.
- Requires GRN GitLab NPM token for `@glorecnet/*` packages; see the framework README for configuration.
