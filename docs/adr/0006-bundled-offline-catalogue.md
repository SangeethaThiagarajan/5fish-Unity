# Bundled offline catalogue: build-time Apollo cache snapshot shipped under public/

> **Superseded by [ADR-0007](./0007-spec-006-via-orama-indexes.md).** The build-time Apollo cache snapshot proposed here turned out to be redundant — the existing Orama search indexes (`gapSearch.dataSources.languages`/`locations`/`programs`) already carry the browsing data spec 006 requires, and they're already PWA-precached via the workbox `**/*.msp.gz` glob. Kept as a record of the considered approach.

To satisfy spec 006 (language list and programme catalogue visible offline on first run), a snapshot of Apollo's normalised cache (per [ADR-0005](./0005-api-response-cache.md)) is generated at build time by running the canonical fragments against the production GraphQL endpoint, then shipped as JSON under `public/catalogue-snapshot.json`. At first launch — before any component renders — a bootstrapper checks whether the persisted Apollo cache (IndexedDB) is empty; if so, it fetches the snapshot and calls `client.cache.restore(snapshot)`. Subsequent fetches use `cache-and-network` to refresh content in the background. The snapshot regenerates on every app release.

## Considered options

- **Curated subset rather than full catalogue.** Rejected: the full catalogue fits in ~5MB (existing Android app's bundled SQLite is this size; Apollo-cache JSON of similar data ~3-5MB gzipped). Curating adds product complexity (which N languages? featured by what criteria?) without solving a real size problem.
- **Bespoke snapshot format (e.g. SQLite shipped to native, separate format for web).** Rejected: introduces two hydration paths each with their own serialization. The Apollo-cache-extract approach uses one format and one hydration call (`client.cache.restore`) on both platforms.
- **First-fetch-after-launch instead of build-time snapshot.** Rejected: violates spec 006 — first-run users in low-connectivity environments would see a blank screen until the network call completes (or fails).
- **Persist the snapshot directly into `idb-keyval` as the seed of `apollo-cache-persist`.** Rejected: tightly couples the snapshot format to apollo3-cache-persist's serialization, which is implementation detail that may change. `client.cache.restore()` is the public API.

## Consequences

- Build pipeline gains a step: a script runs the canonical fragments (per ADR-0005) against the production endpoint, dumps Apollo's cache, writes `public/catalogue-snapshot.json`. Re-runs on every app build.
- First launch with no network shows real content. Spec 006 is honestly delivered.
- Returning users (with a persisted cache from a previous session) skip the snapshot path entirely; it's only consulted on first install or after a wipe.
- Snapshot freshness lags by a release cycle for first-time installers. Refresh-in-background closes the gap once they connect.
- New fragments added after this ADR are automatically covered by snapshot regeneration — no per-feature wiring needed.
- The bootstrapper runs synchronously before component rendering (per wiki Phase 1.3's "cache rehydration must happen before the first component renders, otherwise the user sees a flash of empty state").
