## Context

5fish is a GRN product that gives users access to Gospel audio recordings in their own language, with a strong requirement to work in remote/low-connectivity areas. The pre-existing native Android app was deep in legacy Java; GRN wanted a cross-platform rebuild.

The Capacitor POC (on branch `feature-capacitor-test`, in `.5fish/`) was built in ~2 weeks on top of the existing GAP Nuxt 4 layer. The POC targets three distribution channels from one codebase: native Android, native iOS, and a PWA at `fivefish.org`. All three must work primarily offline after first launch.

Because the POC was built quickly and mostly through AI-assisted sessions, many non-obvious design decisions live only in ephemeral chat transcripts. The specs in this change capture the behavioural contract; this document captures the reasoning behind how that contract is met — the tradeoffs considered, the gotchas discovered, and the integration points that will bite a future developer who doesn't know about them.

## Goals / Non-Goals

**Goals:**

- Durably record the non-obvious decisions made while building the POC, so future changes (by humans or AI) can be evaluated against intent rather than re-derived from code.
- Surface platform-specific gotchas (WebView lifecycle, Android APK asset transforms, full-page nav loss) that are easy to regress.
- Make the GAP-framework deltas (`bundledIndexPath`, search worker changes) visible in one place.

**Non-Goals:**

- Spec the broader GAP framework. The GAP-layer changes made to support this POC are covered here incidentally; a proper GAP-layer spec is out of scope.
- Prescribe implementation for features not yet built (pause/resume downloads, Chromecast, etc.). Those are deferred.
- Document the Android legacy app. It is reference material, not a design target.

## Decisions

### Single codebase, three targets via Nuxt build modes

**Context:** The POC must produce Android, iOS, and PWA builds from the same Vue/Nuxt source.

**Decision:** Use `NUXT_MOBILE=true nuxi generate .5fish` for the mobile build (pure static output, `ssr: false`) and `nuxi build .5fish` for the PWA build (`@vite-pwa/nuxt` active, service worker, install manifest). A single `nuxt.config.ts` branches on `process.env.NUXT_MOBILE` to configure both.

**Rationale:** Keeps one codebase. The mobile build becomes a pure static directory that Capacitor can wrap; the PWA build gets Workbox and the install prompt. A split-repo layout would double maintenance for no gain — the only divergence is "is there a companion server and a service worker." `@vite-pwa/nuxt` is disabled on mobile (`pwa.disable: isMobile`) because Capacitor already provides offline delivery.

**Alternatives rejected:**

- React Native / Flutter rewrite — would mean no code share with the GAP web app.
- PWA-only (no native shell) — insufficient background-capability (audio, downloads) on iOS; no app-store distribution.
- Separate mobile repo — every UI change would need porting.

### Mobile API proxy: a fetch monkey-patch with two jobs

**What "monkey-patch" means:** Replacing an existing global function at runtime with our own wrapper, without changing any caller. The plugin saves `globalThis.fetch`, then reassigns `globalThis.fetch` to a function that either short-circuits, rewrites the URL, or delegates to the saved original. Every caller in the app — our code, GAP-layer code, third-party libraries — transparently goes through the wrapper. The term is mildly pejorative because it's action-at-a-distance: a future developer debugging a weird network request may not think to look at a plugin for the reason.

**Context on what actually hits `/api/*` in the 5fish mobile build:**

| Endpoint                            | Module        | Runs in 5fish mobile?                                                 |
| ----------------------------------- | ------------- | --------------------------------------------------------------------- |
| `/api/send-log-to-gcp`              | `gap-logging` | Yes — fired on every log call                                         |
| `/api/index`, `/api/index/:name`    | `gap-search`  | No — bypassed by `bundledIndexPath` (worker goes to `/indexes/*.bin`) |
| `/api/auth/**`                      | `gap-auth`    | No — `gapAuth.isEnabled: false` disables the handlers                 |
| `/api/backup`, `/api/gap-storage/*` | `gap-storage` | No — 5fish doesn't use `gap-storage`                                  |
| `/api/fileRedir/...`                | GAP utility   | No — not referenced from 5fish pages/components                       |

So: only one endpoint actively fires today.

**Decision:** A client plugin (`mobile-fetch-proxy.client.ts`) wraps `globalThis.fetch` when `runtimeConfig.public.apiBase` is set (which it is only on mobile). The wrapper does two things:

1. **Silences `/api/send-log-to-gcp`** by returning a fake 200 response. There is no log sink running on-device and no point in forwarding log traffic to `fivefish.org` either. Without this, every log call produces a visible failed network request in the native WebView.
2. **Redirects any other `/api/*` call to `${apiBase}/api/*`** as a safety net. Today nothing else fires, but a future GAP-layer change or newly-enabled module (e.g. turning on `gap-storage` for sync) would otherwise hit a dead URL on mobile. The redirect makes that call reach the production server silently.

The plugin is registered with `enforce: 'pre'` to run before code that might capture `fetch` by reference.

**Rationale:** One chokepoint, invisible to the rest of the code, only active on mobile. No call-site audit. The silence-logging job is the reason it exists today; the redirect is defensive infrastructure for tomorrow.

**Alternatives rejected:**

- Environment-specific API URL module — every touch point must import it; easy to miss, and a GAP-layer library we don't own would never use it.
- A native Capacitor plugin that intercepts HTTP — heavyweight for the problem.
- Skip the redirect entirely (silence logging only) — leaves a trap for future work.

**Known limitation:** Code that captures `fetch` into a variable _before_ the plugin runs escapes the wrapper. The `enforce: 'pre'` setting minimises this risk, but does not fully eliminate it for code that runs at module-import time.

**Known duplication (tech-debt):** A second plugin, `disable-remote-logging.client.ts`, also wraps `globalThis.fetch` and also intercepts `/api/send-log-to-gcp`. It predates `mobile-fetch-proxy` and overlaps entirely with it. The two wrappers compose correctly (both short-circuit the log endpoint), but the redundancy is confusing and risks a future "cleanup" removing the wrong one. The intended end state is to delete `disable-remote-logging.client.ts` and keep `mobile-fetch-proxy.client.ts` as the single chokepoint. Flagged in `proposal.md` under "Deferred / Partially Implemented."

### Bundle search indexes into the app (not lazy-download)

**Context:** Offline-first is a product requirement. Search must work on first launch in airplane mode (a realistic scenario for 5fish users).

**Decision:** At build time, pull the current msgpack-serialised Orama index from GCS for each datasource (`5fish:bundle-indexes`), gunzip it, and write it as `.bin` to `.5fish/public/indexes/`. At runtime, when `gapSearch.bundledIndexPath` is set, the search module bypasses the `/api/index*` endpoints and loads `{bundledIndexPath}/{name}.bin` directly inside the worker.

**Non-obvious consequences that were discovered:**

- **`.bin`, not `.msp.gz`.** Android APK packaging transforms or strips files with `.gz` extensions. The bundling script explicitly decompresses before writing, and the worker no longer does runtime gunzip on bundled indexes. This is why `downloadData()` treats bundled and server paths differently.
- **Absolute URLs only for workers.** A Web Worker does not inherit the document's base URL; `fetch('/indexes/foo.bin')` inside a worker fails or resolves wrongly. The main thread resolves `bundledIndexPath` to `window.location.origin + path` before passing it to each worker.
- **No IndexedDB cache for bundled indexes.** Bundled indexes have no authoritative checksum at runtime; if an app update ships a newer index, a cached IDB copy from the previous version would shadow it. The worker skips IDB caching when `bundledIndexPath` is set; re-fetching from the local bundle is cheap. IDB caching stays in place for server-backed GAP apps (which carry a `crc32c` checksum).

**Alternatives rejected:**

- Lazy download on first launch — breaks airplane-mode first use.
- SQLite FTS — loses the Orama-plugin scoring config (`pt15` phonetic for 5fish).
- Ship indexes via a CDN with offline sync — all the complexity of lazy download plus a CDN to run.

### Bundle thumbnails by content hash with a JSON mapping

**Context:** Thumbnail images referenced from bundled search indexes must render offline. The set of images is large (thousands) and each is small.

**Decision:** A bundling script (`5fish:bundle-thumbnails`) walks every `thumbUrl` in every bundled search index, fetches it, hashes the resolved URL with MD5 (12 hex chars), writes it to `.5fish/public/thumbs/{hash}.{ext}`, and emits a `mapping.json` that maps remote `thumbUrl` → local path. At runtime, `useThumbUrl()` loads `mapping.json` once in the background and exposes a synchronous resolver used by every page.

**Rationale:**

- **Content-derived naming** gives free deduplication (two records referencing the same remote image produce one file) and determinism (re-runs are idempotent).
- **Synchronous resolver** avoids blocking paint on a mapping fetch. Early renders get remote URLs; subsequent renders light up local paths. The mapping is small JSON loaded once.
- **Client-side URL rewriting** means every page uses the same shared resolver (`useThumbUrl().resolve`) without per-page branching.

**Alternatives rejected:**

- Hashing the file contents — requires downloading every image before we can name it, and two URLs that happen to produce the same bytes would collapse in ways that surprise.
- Rewriting index contents at build time — couples the thumbnail bundle to the index format.
- Service-worker intercept to redirect image URLs — only works on PWA, not native Capacitor.

### Downloads: native background downloader with fetch fallback

**Context:** Users download whole programs (dozens of tracks, tens of MB each) often on flaky connections. Downloads must continue while the app is backgrounded or the WebView is killed.

**Decision:** Select the download mechanism at runtime:

1. **Native path** — `@capgo/capacitor-downloader` drives the OS's background download service, with `@capacitor/filesystem` for destination resolution. A probe call distinguishes the real native plugin from its web stub ("Method not implemented" → stub → fall back).
2. **Fetch fallback** — on the PWA or when the native plugin isn't present, use `fetch()` streaming into OPFS (Origin Private File System) via `FileSystemDirectoryHandle`. Falls back to base64 + Filesystem write on native if OPFS isn't available.

Page code calls the same composable API (`useTrackDownload()`) regardless of path.

**Non-obvious consequences:**

- **Native events can fire while JS is suspended.** The native downloader emits `downloadProgress` / `downloadCompleted` events, but if the WebView is killed, those events are lost. To avoid stuck-forever "downloading" states, the download-waiting loop cross-checks the filesystem every 5 polls (every 2.5s) — a file of size > 1KB counts as complete even if the completion event never arrived.
- **Resume reconciliation.** On app resume or cold launch, `reconcileOnResume()` walks the manifest and for each track: checks the filesystem; if absent, asks the native downloader for its task state (`checkStatus`); if no task is tracked, marks as errored. This keeps the library truthful after process kills.

**Alternatives rejected:**

- JS-only fetch for everything — WebView suspension stops the transfer on iOS; fails on large downloads.
- OS-specific native code — eliminates the cross-platform benefit.
- Workbox background-sync for downloads — PWA-only and has poor fidelity for binary streams.

### Dual storage for the download manifest: Filesystem + IndexedDB

**Context:** The manifest (which programs have been downloaded, which tracks, metadata for display) must survive WebView process kills. A single storage medium is a single point of failure for this fidelity-critical record.

**Decision:** Write the manifest to both `@capacitor/filesystem` (`audio/downloads-manifest.json`) and IndexedDB (`5fish-downloads` DB, `manifest` store) on every save. On read, try Filesystem first; fall back to IndexedDB if the file is missing.

**Rationale:** Filesystem is the primary because it's inspectable and survives everything short of an uninstall; IndexedDB survives cases where Filesystem writes have been rolled back or the plugin is temporarily unavailable. The cost of the extra write is negligible (a JSON file measured in KB).

**Alternatives rejected:**

- localStorage — unreliable on iOS WebView (can be purged when the process is killed).
- Only IndexedDB — no filesystem trail for debugging; vulnerable to browser storage reset.
- Only Filesystem — fine on native, but OPFS on web needs a different write path, complicating the single-source-of-truth story.

### Now-playing state: sessionStorage, not Pinia/reactive singleton alone

**Context:** Capacitor's native build is Nuxt SSG (static generate). Some navigations cause a full WebView page reload (the browser history is not a pure SPA history in all cases). A pure in-memory Vue state singleton would be wiped on those reloads and the persistent mini-player would disappear mid-playback.

**Decision:** `useNowPlaying` keeps a reactive state singleton AND persists it to `sessionStorage` on every change. The composable loads from `sessionStorage` when the module initialises so state survives a full-page navigation. If the persisted state has `playing: true`, the composable eagerly re-initialises `NativeAudio` so the lock-screen/notification controls stay attached.

**Rationale:** `sessionStorage` is synchronous, scoped to the app session, and survives full-page loads within the same session — exactly the semantics we need.

**Alternatives rejected:**

- Pinia store alone — wiped on full-page nav.
- localStorage — too durable; we'd resurrect state across app launches, which is wrong for "now playing."
- Route-only SPA navigation — would require auditing every `router.push` / `navigateTo` for full-reload triggers; easier to make the state survive than the navigation.

### Audio: NativeAudio for native, HTMLAudioElement for web, same composable API

**Context:** Native needs lock-screen controls, background playback, and media-session integration. Web has none of that available at the same fidelity, but still needs in-app play/pause + MediaSession API for browser media controls.

**Decision:** `useNowPlaying` probes for `@capgo/native-audio` at first use. If present, route play/pause/seek/speed through the native plugin (which handles background + lock screen automatically). If absent (or if NativeAudio throws on init), fall back to an `HTMLAudioElement` + the MediaSession API for browser notification-shade controls. Page code is unaware of the choice.

**Non-obvious consequences:**

- **Stream-fallback when local playback fails.** If a downloaded-file play attempt errors (file corrupt, permission issue, codec quirk), the code retries with the remote URL. Better to fall back silently than surface a confusing "your download is broken" error while the user is online.
- **Auto-advance uses a transition flag (`isTransitioning`).** Without it, the `complete` event fires as the next track's preload runs and causes double-skipping.

**Alternatives rejected:**

- HTML5 audio only — no iOS lock-screen + background audio parity.
- Native-only — eliminates the PWA target.
- Home-grown native plugin — reinventing what `@capgo/native-audio` does.

### Deep-link routing: single parser for both `fivefish://` and HTTPS

**Context:** Deep links arrive via three distinct paths: `App.getLaunchUrl()` on cold start, `App.addListener('appUrlOpen')` while running, and direct browser navigation for HTTPS URLs on the PWA.

**Decision:** `deep-links.client.ts` exposes a single `handleUrl(url)` that parses both custom-scheme (`fivefish://deeplink/LANGUAGE/{id}` etc.) and HTTPS (`https://fivefish.org/language/{id}` etc.) and routes accordingly. All three entry points call the same function.

**Non-obvious: route restoration on cold launch.** When the native app cold-launches without a deep link, we want to restore the last route (useful on iOS where WebView process kills are frequent). We persist the current route to `@capacitor/preferences` on every `router.afterEach`, and on launch we register a one-time `addRouteMiddleware('restore-route', ...)` that redirects from `/` to the saved route once the initial navigation settles. Earlier attempts used direct `router.replace()` in the plugin body but got clobbered by Nuxt's initial navigation. Deep links take precedence — if the launch URL routes to a page, we skip route restoration.

**Alternatives rejected:**

- localStorage for last-route — loses state when iOS WebView is killed.
- Writing to the URL hash — ugly and interacts with Vue Router's own state.

### Bible: DBP + DBL merged, `Promise.allSettled` for fault isolation

**Context:** Bible content comes from two independent services (DBP / Bible Brain and DBL / api.scripture.api.bible). Each service has different coverage per language; showing only one would blank the list for many languages. Each service also has its own downtime.

**Decision:**

- `getBibles(language)` queries both services with `Promise.allSettled` and merges successful results. A single-service outage does not blank the list if the other service has content.
- Bible identifiers are designed to route themselves: **16-char hex = DBL, everything else = DBP** (`detectApiType()`). Runtime calls for filesets, chapters, audio, text dispatch purely on that rule — callers never pass a "source" flag.
- DBL returns verse text as HTML; we parse with a tag-split regex rather than a full HTML parser because the structure is stable and DOMParser is unavailable in all our contexts.

**Rationale:** Merging expands coverage. Identifier-based routing keeps the calling code clean.

**Alternatives rejected:**

- DBP-only — insufficient language coverage.
- DBL-only — DBL lacks some content and has a different API shape for audio.
- Passing a `source` field alongside every ID — every call site would have to carry and forward it.

### Jesus Film via Arclight with English fallback

**Context:** Arclight's `languageId` is a distinct identifier space (not ISO); not all ISO languages map to an Arclight language.

**Decision:** `getLanguageId(iso3)` looks up the Arclight language by ISO; on miss or error, returns `529` (English). Videos are fetched for that language ID; if empty, the UI shows English content rather than an empty state.

**Alternatives rejected:**

- No fallback — users in unmapped languages see a dead-end screen.
- Multi-language probing — more complex and the content mostly exists in English anyway.

### LUMO: DBP's video-stream Bibles, UI'd as "Gospel Films"

**Context:** DBP exposes `video_stream` filesets (e.g. LUMO Gospel Films) alongside its audio Bibles. These are scene-segmented video (each passage is a book/chapter/verse range with its own HLS stream) — semantically Bible, but consumed as video.

**Decision:** Fetch LUMO editions via DBP's `bibles` endpoint filtered to `media=video_stream`, expose them on the language page as a "Gospel Films" section beside the audio Bible editions (not as a top-level video category), and play passages through a dedicated `/lumo/[bibleAbbr]` page that uses HLS streaming.

**Rationale:** Bible-aligned content belongs with Bibles. Grouping LUMO under "videos" alongside Jesus Film would blur content semantics for the user.

### Wi-Fi-only download setting — documented intent, not yet enforced

**Current state:** A user-visible setting (`wifiOnlyDownloads`) exists in `useSettings()` and persists. The download composable does not check it before starting a transfer; the native downloader is always called with `network: 'cellular'`.

**Why documented anyway:** The spec (`5fish-offline-downloads` REQ: _User has control over when downloads use cellular data_) records intended behaviour so a future change closes the gap. Flagged in `proposal.md` under "Deferred / Partially Implemented."

**Closing the gap (sketch):** Before starting a download, consult `@capacitor/network`'s `connectionType`. If `wifiOnlyDownloads === true` and `connectionType !== 'wifi'`, queue and wait for a Wi-Fi event rather than transferring.

### Behavioural testing: Maestro on real devices, not unit tests

**Context:** The POC integrates across many asynchronous, lifecycle-sensitive surfaces: WebView process kills, native downloader callbacks that fire while JS is suspended, background audio, deep links, SSG full-page navs. A unit test of a composable cannot exercise any of these — the interesting failures only appear on a real device.

**Decision:** Use two complementary test harnesses:

- **Maestro flows** under `.5fish/maestro/*.yaml` (33 flows, `appId: net.globalrecordings.fivefish.dev`) — real-device end-to-end tests of the Capacitor app. Each flow launches the app (or force-kills and relaunches it), drives it like a user would (`tapOn`, `inputText`, `scroll`), and asserts on visible text (`assertVisible`) plus screenshots. This is the main behavioural test suite.
- **Playwright tests** at `.5fish/tests/web-app.spec.ts` (14 tests, Chromium against `localhost:3000`) — cover the PWA target, including web-specific paths that Maestro cannot exercise on a device: OPFS-backed downloads, `HTMLAudioElement` fallback initialisation, SPA routing, presence of page chrome.

A third directory, `.5fish/maestro/android/*.yaml`, is **not** a test suite for the Capacitor app — its `appId` is `net.globalrecordings.fivefish` (the legacy native Android app). Its purpose per its README is to generate reference screenshots of the legacy app as a visual target for the Capacitor rebuild. Those flows must **not** be cited as evidence of Capacitor-POC coverage.

**Why this matters for the spec:** The Maestro flows are, in effect, pre-existing behavioural specifications — often for the same scenarios the OpenSpec capabilities describe. `maestro/route-restore.yaml` exercises exactly the "cold launch restores last route" requirement in `5fish-capacitor-shell`; `maestro/download-flow.yaml` exercises the download-and-verify path in `5fish-offline-downloads`; `maestro/bible-offline.yaml` exercises offline Bible playback in `5fish-content-integrations`; `maestro/gospel-films.yaml` exercises LUMO passage playback. Many OpenSpec scenarios correspond 1:1 to an existing executable flow.

**Rationale:** Behavioural (device-level) coverage catches the kill-resilience, background-completion, deep-link, and full-page-nav bugs that are the actual hazards of this app. Unit tests would give false confidence — a mocked `NativeAudio` tells you nothing about whether real audio survives a real screen lock. Maestro is low-friction for Claude sessions to author because the DSL is short and the assertions are visual.

**Alternatives rejected:**

- Vitest + happy-dom unit coverage of composables — catches logic bugs but none of the lifecycle bugs, which is where risk actually lives.
- Playwright on the PWA as the _only_ harness — covers the web target but misses native-only behaviour (NativeAudio, background downloads, custom URL schemes). Used alongside Maestro, not instead of it.

**Implication for future spec work:** OpenSpec scenarios and Maestro flows should be cross-linked as the spec/test pair matures. A scenario without a Maestro flow is a testability gap; a flow without a spec is an untyped behaviour. Cross-linking is tracked as a future task in `tasks.md` rather than attempted in this change.

## Risks / Trade-offs

| Risk                                                                                                                                                                   | Mitigation                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bundled indexes grow unbounded with catalogue size.** The msgpack + `.bin` bundle is already ~MB-scale; many more datasources would bloat the APK/IPA.               | Keep bundled datasources to what the home/search flows need. Large or auth-gated datasets must stay server-backed.                                                                                                                                      |
| **Thumbnail bundle likewise grows.** Thousands of small files are already present.                                                                                     | Bundling script deduplicates by content-hash; if bundle size becomes an issue, a future change can introduce tiered quality (small bundled, large on-demand).                                                                                           |
| **App-update shipping a new index but not the matching thumbnails.** Index references a URL whose local copy isn't in the bundle.                                      | Thumbnails MUST be rebundled whenever indexes are rebundled. Spec REQ: "Bundled thumbnails cover all images referenced by bundled indexes" catches this. Worth adding a build-time check that every `thumbUrl` in every bundled index has a local copy. |
| **Download reliability hinges on filesystem cross-check.** If the filesystem check is removed, backgrounded-completed downloads will stay stuck "downloading" forever. | Captured as a design decision here and mirrored in `5fish-offline-downloads` REQ: "Foreground resume reflects background progress."                                                                                                                     |
| **`sessionStorage` isn't shared across full-page navs in every runtime.** If a Capacitor future release changes WebView behaviour, now-playing state could drop.       | Covered by REQ: "Now-playing state survives full-page navigation" — a scenario breaking this requirement would be caught in testing.                                                                                                                    |
| **DBL HTML parsing is tag-structure-dependent.** If DBL changes its response HTML shape, verse extraction breaks silently (verses go missing).                         | Parsing is confined to one function; a smoke-test per Bible edition would be a cheap safeguard.                                                                                                                                                         |
| **Hardcoded English fallback for Arclight.** A power user in an unmapped language would see English content without explanation.                                       | Spec REQ: "Language has no Arclight content" codifies the behaviour. UI could be clearer ("Jesus Film isn't translated into your language yet — here's English"), but that's a UX change, not a design one.                                             |
| **Retroactive specs may embed accidents as requirements.** Something that landed as a bug might be spec'd as intended behaviour.                                       | Two flags already surfaced: Wi-Fi-only non-enforcement (REQ 9), and playback behaviour on offline-plus-non-downloaded tracks (REQ 2). Both are in the "Deferred / Partially Implemented" section of the proposal.                                       |

## Migration Plan

Not applicable — this is a documentation-only change.

- **Rollback:** `rm -rf openspec/changes/document-5fish-capacitor-poc` (or `git revert`). No runtime effect.
- **Archive (once reviewed):** `openspec archive document-5fish-capacitor-poc` will promote the specs to `openspec/specs/` as the new baseline.

## Open Questions

- **Should `bundledIndexPath` become a first-class `gap-search` spec rather than living inside `5fish-offline-search`?** Right now it's documented only in the 5fish capability. If another GAP-layer app adopts Capacitor, the right move is to extract a `gap-search` spec. Deferred.
- **Should the `mobile-fetch-proxy` be in the GAP layer rather than 5fish?** It's generic (any Capacitor-packaged GAP app will need the same pattern). Keeping it in 5fish until a second consumer appears.
- **Is `sessionStorage` the right home for now-playing state on PWA?** On PWA there are fewer full-page navs, so persisting to `sessionStorage` is slightly more conservative than needed. Leaving it because the cost is trivial and the behaviour is consistent across targets.
- **How will we keep specs and code honest over time?** OpenSpec has no automatic enforcement. A human (or AI) has to notice when code drifts from the spec. Unresolved — worth a project-memory note once we've had the first few changes.
