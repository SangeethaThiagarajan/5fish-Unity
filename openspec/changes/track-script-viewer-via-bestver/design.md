## Context

The 5fish track script viewer (`app/pages/script/[programId].vue`) currently resolves a track to its script text via:

1. `programTracks(filter: progSetId)` → returns `id, name, track, audioUrl, scriptNo`.
2. `scripts(filter: scriptNo)` → returns all script versions in all languages for that scriptNo.
3. JS picks `langTag === navigator.language`, falling back to `'en'`, falling back to first.
4. `scriptSections(filter: scriptId)` → returns sections for the picked script.
5. If the picked script's sections array is empty, regex-split the picked script's `text` blob on `/[Pp]icture\s*(\d+)\b/g` and use that.
6. Look up the current track's section by extracting the picture number from the track name with a second regex.

Two failure modes:

- For Swahili Good News (scriptNo 395), `scripts(scriptNo: 395, langTag: en)` returns 31 indistinguishable rows. We pick the first (id 5746), which has 0 sections, so we drop into the regex fallback. The user sees English text from `scripts.text` regardless of the actual track language.
- For any track whose name doesn't say "Picture N" we can't determine which slice of the regex-split blob to show.

GitLab `glorecnet/grn-application-platform/graphql-server#147` resolved the schema gaps:

- `programTrack.picNo` (and `picture`) — authoritative picture number from the `set` feed.
- `script.bestVer: Boolean` — the canonical version per `(scriptNo, langTag)`. Filtering by it returns at most one row per language.
- Same fields on `programItems`.

The change is therefore client-side only: rewire the viewer to use these fields, drop the regex fallbacks, and pick the script that actually matches the track's language.

## Goals / Non-Goals

**Goals**:

- Deterministic resolution from `programTrack` to the matching `scriptSection` row, with no client-side regex.
- Show script text in the track's native language when a `bestVer` exists for that language; otherwise fall back to the user's UI locale, then English.
- Preserve `scriptSection.name` and `scriptSection.bibleRef` rendering already wired up.
- Keep the viewer working against a GraphQL endpoint that hasn't yet deployed the new fields (graceful degradation while the server rollout propagates).

**Non-Goals**:

- Bundling / offline access to script text. (Today's behavior is online-only; that's preserved.)
- Server-side schema work — handled in graphql-server#147.
- Rendering inline Bible passages, picture thumbnails, or audio sync against the script. The `picture` field is fetched but not rendered in this change.
- Migrating other consumers of `useProgramCache` or other `scripts` queries elsewhere in the app.

## Decisions

### D1: Resolve track language via `languages(ids: langNo).isoCode`, then filter `scripts` by `langTag`

`programTrack.langNo` is a numeric GRN language id (e.g. 3090 for Swahili [Kenya]). The `script` type keys language by ISO `langTag` (e.g. `sw`). The `language` type already exposes `isoCode` — one extra query (cached per-progSet) maps `langNo → isoCode` so we can ask the server for the right-language script directly.

Alternatives considered:

- _Filter scripts by `langNo` directly._ Rejected: `script` does not expose `langNo`; the server silently ignores unknown filter fields, so this would look like it works but return all rows.
- _Use `navigator.language` only._ Rejected: this is what the existing code does, and is the bug we're fixing — the user listening to Swahili audio expects Swahili script.

### D2: Use `bestVer: { eq: true }` to disambiguate among same-langTag rows

With `script.bestVer` exposed, `scripts(filter: { scriptNo, langTag, bestVer: { eq: true } })` returns exactly one row per language. That collapses the "31 indistinguishable English rows" problem to a single canonical pick.

Alternatives considered:

- _Try every same-langTag candidate until one has sections._ Rejected: O(N) extra queries on every script open; depends on a `scriptSections` lookup as a side effect.
- _Pick by `length` or `text` length._ Rejected: heuristic, not robust.

### D3: Order of language preference: track-language → UI locale → English → first available

When the track-language `bestVer` script exists, render that. If not, try the user's UI locale (`navigator.language.split('-')[0]`). Then English. Then any. This matches how a non-English speaker who has temporarily switched their device to English would expect things to work.

### D4: Drop `splitByPicture()` and `getPictureNumber()` regexes

`programTrack.picNo` is authoritative — no need to extract picture numbers from track names. `scriptSections.picNo` already keys section content. Once both are present we have a clean integer-to-integer lookup.

### D5: Graceful degradation while production catches up

Until the server rollout reaches `https://gql.globalrecordings.net/graphql`, the new fields and filter aren't available. We keep one safety net: if `scripts(... bestVer: true)` returns the GraphQL validation error "Cannot query field 'bestVer'", fall back to the current `pick first by langTag` heuristic plus the existing fallback path. The fallback can be deleted in a follow-up once the field is live in production for two weeks.

Alternatives considered:

- _Server feature-flag._ No mechanism in graphql-server.
- _Hardcoded version cutover date._ Rejected — server release date isn't fixed.

### D6: Cache shape stays per-`scriptNo`

The viewer continues to cache one `CachedScript` per `scriptNo` for the duration of the page load. The cache value is a `Map<picNo, ScriptSection>`. This matches the existing structure and avoids re-fetching when navigating between tracks of the same scriptNo.

## Risks / Trade-offs

- _[Risk] Production server rollout is delayed → users see "no script text"._ Mitigation: D5 keeps the existing path as fallback. Add lightweight detection so we don't make repeated `bestVer` queries that we know will fail.
- _[Risk] `bestVer` returns multiple rows for some `(scriptNo, langTag)` combinations (data quality)._ Mitigation: take the first row from the filtered set (current heuristic, but now over a much smaller candidate pool); log a one-off warning so we can flag affected scripts to GRN data team.
- _[Risk] `picNo` is null for some tracks (music, intros)._ Mitigation: render the script in unsegmented form (concatenated section texts) as a fallback. Consistent with current behavior for non-shared-script programs.
- _[Trade-off] Two queries instead of one (`languages(langNo)` + `scripts(...)`)._ Acceptable: `languages(langNo)` is small and cacheable; the dropped `scriptSections` round trip when we take the wrong `scriptId` is more expensive in practice.

## Migration Plan

1. Land the client change behind D5's runtime fallback (no flag flip; both paths coexist).
2. Smoke-test against staging once the server change is live there.
3. Verify against production once `bestVer` is generally available.
4. Remove the fallback path in a follow-up change once production has had `bestVer` for ≥ 2 weeks.
5. Maestro `track-script.yaml` re-run against the Android emulator covers the regression surface.

Rollback: revert the client commit. No DB migration, no data loss.

## Open Questions

- Does `bestVer` return exactly one row per `(scriptNo, langTag)` for all production data, or are there edge cases? Track for follow-up after the change is live.
- Should we also wire `programItems.picNo` somewhere? Out of scope for this change — flagged for whoever owns the program-items rendering.
