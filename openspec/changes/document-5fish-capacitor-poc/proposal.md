## Why

The 5fish Capacitor POC was built rapidly (≈2 weeks, AI-assisted) and the reasoning behind key offline-first, cross-platform, and reliability decisions lives only in ephemeral chat sessions. Without a durable spec, future changes — human or AI — cannot be reviewed against intended behavior, and non-obvious decisions risk being refactored away. This change retroactively formalises the POC as spec'd capabilities so subsequent work has a stable contract to build against.

## What Changes

- Capture the behavioural requirements of the 5fish Capacitor app as OpenSpec capabilities.
- Record the non-obvious design decisions (storage fallback chains, bundled index format, WebView-kill resilience, native-vs-web adapters) in `design.md`.
- Scope documentation to the POC as it exists on `feature-capacitor-test`. Unimplemented items from `ROADMAP.md` (Chromecast, flipchart, language-zip download, etc.) are out of scope — they remain future changes.
- No code changes. This is a documentation-only change.

## Capabilities

### New Capabilities

- `5fish-capacitor-shell`: Native packaging (Android/iOS) of the 5fish Nuxt SSG app via Capacitor, plus PWA output for the web target. Covers build pipeline (`NUXT_MOBILE=true` → `nuxi generate`), `cap sync`, deep-link URL schemes, and the mobile-vs-web runtime split (`apiBase` proxy, SSR disable, asset bundling).
- `5fish-offline-search`: Client-side Orama search with indexes bundled into the app (no server round-trip on mobile). Covers the `bundledIndexPath` contract, `.bin` packaging, worker-based loading, and cache behavior on both PWA and native.
- `5fish-offline-content`: Bundled thumbnails + local URL rewriting, so the app renders its first screen with no network. Covers the thumbnail mapping artifact and URL resolution at runtime.
- `5fish-offline-downloads`: Per-track and per-program downloads that survive WebView process kills and app backgrounding. Covers the dual storage (Capacitor Filesystem on native, OPFS on web), dual-manifest (Filesystem + IndexedDB), native-vs-fetch downloader selection, and resume reconciliation.
- `5fish-audio-playback`: Persistent background audio with lock-screen / media-session controls, auto-advance, speed control, and seamless fallback from downloaded local file to streaming URL. Covers the NativeAudio-vs-HTMLAudio adapter, sessionStorage-backed now-playing state (survives Capacitor full-page navs), and media-session wiring.
- `5fish-content-integrations`: External content APIs that the POC depends on — Arclight (Jesus Film), DBP v4 + DBL (Bible text/audio/verse-sync), GRN GraphQL. Covers endpoint contracts and the keys/assumptions the app relies on.

### Modified Capabilities

_None._ The 5fish work is the first time this codebase has adopted OpenSpec, so there are no prior specs to modify. The GAP-framework-level changes made to support Capacitor (e.g. `bundledIndexPath` option in `gap-search`) are described here as part of `5fish-offline-search` rather than as a modification to a separate `gap-search` spec, since that spec does not yet exist.

## Deferred / Partially Implemented

Requirements captured in these specs that the POC does **not** fully satisfy today. They are documented as intended behavior so future work can close the gaps.

- **`5fish-offline-downloads`: Wi-Fi-only download restriction.** A user-visible setting exists and persists, but the download layer does not currently enforce it — downloads proceed regardless of network type. (REQ: _User has control over when downloads use cellular data_.)
- **`5fish-offline-downloads`: Pause / resume / cancel individual downloads.** The native Android app exposes these controls; the Capacitor POC does not. No requirement is yet written for this; it would be added when the feature is designed.
- **`5fish-capacitor-shell`: Duplicate `fetch` wrappers.** Two plugins (`disable-remote-logging.client.ts` and `mobile-fetch-proxy.client.ts`) both wrap `globalThis.fetch` and both silence `/api/send-log-to-gcp`. The intended end state is a single wrapper (`mobile-fetch-proxy`); the older one should be deleted. Behaviour is correct today but the redundancy is a cleanup hazard.

Items from `.5fish/docs/ROADMAP.md` that are deferred entirely (Chromecast, flipchart track pictures, language-zip download, etc.) are out of scope for this change and are not spec'd here.

## Impact

- **Documentation only.** No application code changes.
- **Consumers of the spec:** future Claude Code sessions working on 5fish; GRN developers extending or forking the POC; the author, after chat-session memory has decayed.
- **Relationship to existing docs:** `.5fish/docs/ROADMAP.md` and `.5fish/docs/android-app-catalog.md` remain useful feature inventories but are not behavioral contracts. The OpenSpec capabilities supersede them as the source of truth for _what must be true_ about the POC; those docs stay as discovery/reference material.
- **Relationship to GAP framework:** small additions already merged (`bundledIndexPath`, extra search types) are documented under the 5fish capabilities rather than as retroactive specs for the GAP layer itself. Spec'ing the broader GAP framework is deliberately deferred to avoid scope creep.
