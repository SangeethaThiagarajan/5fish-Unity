## Why

The track script viewer in 5fish currently has to guess which script record corresponds to a given audio track. A single `scriptNo` may have many `script` rows sharing the same `langTag` (Swahili Good News, scriptNo 395, has 31 rows with `langTag: "en"`), and our existing logic — "pick the first `en` row, fetch its sections, fall back to regex-splitting full text" — frequently lands on an empty version (e.g. scriptId 5746 has 0 sections while 6763 / 6426 each have 41).

GitLab `glorecnet/grn-application-platform/graphql-server#147` is now resolved server-side by Rob McDonell with the addition of:

- `picNo` and `picture` fields on `programTracks` and `programItems`,
- a `bestVer: Boolean` field on `script` indicating the canonical version per `(scriptNo, langTag)`.

We now want to consume those fields from 5fish so the viewer becomes deterministic, drops the regex fallback, and always finds the right section.

## What Changes

- Replace the current two-hop (`scripts(scriptNo)` → pick first `en` → `scriptSections(scriptId)`) plus `splitByPicture` regex fallback with a single deterministic flow that uses `bestVer` and the new `picNo` field on the track.
- Update the `programTracks` GraphQL query in `useProgramCache.ts` to also request `picNo` (and optionally `picture`) so the viewer doesn't need to derive picture number from the track name.
- Rewrite `fetchScript()` in `app/pages/script/[programId].vue` to:
  1. Filter `scripts(scriptNo, langTag, bestVer)` to get exactly one canonical script per language.
  2. Prefer the language matching the track's `langNo` (resolved to ISO via `languages(ids: langNo)`) → fallback to the user's UI locale → fallback to English.
  3. Fetch `scriptSections(scriptId)` once and look up the section by `track.picNo`.
- Remove `splitByPicture()` and the `combined` text fallback now that selection is unambiguous.
- Remove `getPictureNumber(trackName)` regex helper — `track.picNo` is authoritative.
- Update the Maestro `track-script.yaml` flow's stale comment.
- Maintain a small client-side feature flag / fallback so the viewer keeps working against the production GraphQL endpoint while the new fields propagate from staging to production.

## Capabilities

### New Capabilities

- `track-script-viewer`: rendering per-picture script text alongside an audio track, with deterministic resolution from a `programTrack` to the matching `scriptSection` row.

### Modified Capabilities

<!-- None — no prior spec for this capability exists in openspec/specs/ -->

## Impact

- **Code**: `app/pages/script/[programId].vue`, `app/composables/useProgramCache.ts`, `maestro/track-script.yaml`.
- **GraphQL dependency**: requires `programTrack.picNo`, `script.bestVer`, and `script.bestVer` filter support on the active GraphQL endpoint (`https://gql.globalrecordings.net/graphql`). Until the change lands in production, the viewer must degrade gracefully.
- **No backend / API work in this repo** — server changes are tracked in graphql-server#147.
- **No DB / migration / auth impact.**
- **User-visible**: script viewer now shows the correct text for non-English programs (e.g. the Swahili audio user sees the Swahili script when a `bestVer` exists for that language) and the correct heading + bibleRef for every supported script.
