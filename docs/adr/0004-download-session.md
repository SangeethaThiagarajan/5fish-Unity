# DownloadSession: public seam for the download module

The download module presents a `DownloadSession` interface to callers (pages, plugins, the `AudioUrlResolver` from [ADR-0002](./0002-audio-backend-seam.md)): `isDownloaded`, `localPathFor`, `enqueue`, `cancel`, `remove`, `state`, `completedPrograms`, plus a couple of lifecycle hooks. Reconciliation (manifest ↔ file store ↔ live download tasks) runs internally on session construction and in response to Capacitor's `App.resume` event — `reconcileOnResume` is no longer part of the public surface. Internally, the session composes `DownloadedFileStore` ([ADR-0003](./0003-downloaded-file-store.md)), `DownloadBackend` (interface; `CapgoDownloaderBackend` and `FetchBackend` adapters today; the wiki Phase 2.2 custom URLSession plugin slots in as a third), and a `DownloadManifest` that persists via `$storage` ([ADR-0001](./0001-storage-via-gap-storage.md)) with `persist: false`. The previous 898-line `useTrackDownload.ts` becomes a thin Vue wrapper exposing ~6 reactive refs and ~4 commands.

## Considered options

- **Keep the current 898-line composable, just facade the public surface.** Rejected: the file would only get worse, and the wiki Phase 2.2 demands richer download semantics (priority queue, background tasks, orphan-file scanning per spec 106) that compound the existing tangle. Doing the surgery now means Phase 2.2 is a focused plugin swap, not a re-architecting.
- **Persist download state in SQLite via `@capacitor-community/sqlite`** — as the wiki Phase 2.2 originally specified. Rejected: the data is key-value-shaped (`Record<programId, ManifestEntry>` plus `Record<trackId, DownloadState>`); SQL queries aren't called for; introducing a SQLite plugin contradicts ADR-0001's single persistence path. Wiki Features.md Phase 2.2 was updated alongside this ADR to reflect the change.
- **Extract a generic resume-event seam now** so multiple modules can subscribe to `App.resume` cleanly. Deferred: only one other consumer exists today (`app/plugins/deep-links.client.ts`); two subscriptions to the same event is acceptable until a third consumer appears.
- **Persist the manifest via `$storage`'s default `persist: true` (server-synced).** Rejected: file paths reference local OPFS or native filesystem state and are meaningless on another device. Per-device only.

## Consequences

- The four caller sites that called `reconcileOnResume()` (`app/plugins/deep-links.client.ts:109,135`, `app/pages/downloads.vue:96`, `app/pages/language/[languageId].vue:579`) drop those calls. Reconciliation becomes the session's internal contract.
- The public surface narrows from 13 destructured items to ~8.
- The Phase 2.2 custom Capacitor plugin (URLSession with background-session config, priority queue, `enqueue/pause/resume/cancel/getStatus/listActive` interface — already specified in wiki Features.md) slots in as a third `DownloadBackend` adapter when it lands. The session, file store, and manifest don't change.
- `AudioUrlResolver` (ADR-0002) consumes `DownloadSession.localPathFor()` directly; the indirection through `useTrackDownload.getLocalUri` disappears.
- Migration: existing on-device manifests in Capacitor Filesystem + IndexedDB are wiped on first run after the refactor (no real users yet, per ADR-0001).
- The `DownloadBackend` seam mirrors the `AudioBackend` seam (ADR-0002) — same pattern, same rationale (real seam, two adapters today, future custom Capacitor plugin slots in cleanly). The two seams are independent: download and playback are separate concerns even though the audio resolver consumes one and the player consumes the other.
