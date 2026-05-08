# Spec 006 satisfied by existing Orama search indexes; no separate Apollo cache snapshot

The build-time Apollo cache snapshot proposed in [ADR-0006](./0006-bundled-offline-catalogue.md) is redundant. The bundled Orama search indexes (`languages`, `locations`, `programs` datasources defined in `config/gapSearch.config.ts`, served at `/indexes` and PWA-precached via the workbox `**/*.msp.gz` glob in `nuxt.config.ts`) already carry the canonical browsing data spec 006 requires: language list with names/metadata, location-country-region hierarchy, and program-level metadata (name, progtime, description, thumbnail, langName, progType). First-run users in low-connectivity environments browse through the search composable backed by these indexes; spec 006 is satisfied without shipping a duplicate Apollo cache snapshot.

Apollo's normalised cache (per [ADR-0005](./0005-api-response-cache.md), persisted on IndexedDB) handles relational/detail data separately. Browse-shape pages read from Orama; detail pages (program tracks, etc.) hit the network and Apollo persists the response for subsequent offline access. The two stores are kept distinct — Orama for search-indexed entries, Apollo for relational documents — rather than hydrating Apollo from Orama at first launch.

Supersedes ADR-0006.

## Considered options

- **Generate a separate Apollo cache snapshot at build time** (ADR-0006's original decision). Rejected: duplicates data already shipped via Orama indexes. Two snapshots of the same languages/locations/programs would compete for bundle size and risk drift; the build script and ship pipeline would carry the cost without measurable benefit.
- **Hydrate Apollo's cache from Orama at first launch** (push Orama entries into Apollo via `cache.writeFragment` so `cache-first` queries against Apollo work without a network call). Rejected: tightly couples Apollo fragment field selections to Orama's `storedProperties`. Adding a field to a browsing tile would require updating the Orama config (re-run index build), the Apollo fragment, and the hydration mapping. Keeping the stores distinct, with each access pattern reading from the store fit-for-purpose, is honest about what each is for.
- **Drop offline browsability entirely.** Rejected: violates spec 006.

## Consequences

- The build-time catalogue-snapshot pipeline proposed in ADR-0006 is not built. No `public/catalogue-snapshot.json`. No additional build script.
- First-run users with no connectivity browse via Orama: language list, country list, region list, program list per language. The same paths search composables use.
- Drilling into a program detail page on first launch with no connectivity hits a network call that fails; the page shows an explicit "not yet loaded" state. (This is no worse than ADR-0006's original plan would have been — a snapshot of the program list wouldn't have carried tracks either.)
- Fields needed for browsing tiles are constrained by each Orama datasource's `storedProperties`. Adding a browsing-tile field requires updating the Orama config and re-running the index build — a small cost relative to maintaining a parallel snapshot.
- Returning users with previously-fetched detail data still benefit from Apollo's IDB persistence (per ADR-0005); Apollo cache survives app kill independently of the Orama indexes.
- Pages know which store to use based on shape: browse/search → Orama via the gap-search composable; entity detail → Apollo via `useAsyncQuery`. The split is documented; future modules should follow the same discipline.
