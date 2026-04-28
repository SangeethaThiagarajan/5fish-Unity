## 1. Confirm new GraphQL fields are reachable

- [x] 1.1 Probe the active GraphQL endpoint (`https://gql.globalrecordings.net/graphql`) for `programTrack.picNo`, `programTrack.picture`, and `script.bestVer`. Capture which fields validate so we know whether the runtime fallback (D5) is needed in practice. **Result (2026-04-28): production endpoint returns `Cannot query field "picNo"` / `"picture"` / `"bestVer"` — none of the new fields are live yet, so the legacy path will execute by default. Filter `bestVer: { eq: true }` is silently ignored (returns all rows) per the schema's "accept unknown filter fields" behavior — we must detect this via the field-validation error path on selection sets, not the filter input.**
- [x] 1.2 If staging endpoints are available, probe staging too and note the rollout state in the PR description. **Result: only one endpoint is configured in `nuxt.config.ts` and `scripts/bundle-thumbnails.js` (`https://gql.globalrecordings.net/graphql`). No separate staging URL — flag in PR description that this can only be verified once the rollout reaches that endpoint.**

## 2. Update GraphQL queries

- [x] 2.1 Add `picNo` (and `picture`, since it's free) to the `programTracks` query in `app/composables/useProgramCache.ts`. **Revised: the script viewer fetches its own tracks via `gqlFetch` directly (`[programId].vue:291`), independent of `useProgramCache`. To avoid breaking unrelated consumers when production GraphQL doesn't yet have `picNo`, leave `useProgramCache` untouched and add the new fields only to the script-viewer page's track query (covered in task 3).**
- [x] 2.2 Extend the `ProgramTrack` interface in `useProgramCache.ts` and any consumer types (`app/pages/program/[programId].vue` `ProgramTrack`, `app/pages/script/[programId].vue` `tracks` type) with `picNo: number | null` and `picture: string | null`. **Revised: only the script-viewer page's local `tracks` ref needs the new fields. `useProgramCache.CachedTrack` and `program/[programId].vue ProgramTrack` keep their current shape.**

## 3. Rewrite `fetchScript` in `app/pages/script/[programId].vue`

- [x] 3.1 Add a helper that resolves `programTrack.langNo → isoCode` via `languages(ids: [langNo]) { isoCode }`, with a per-page memo so we only call it once per unique langNo.
- [x] 3.2 Replace the current two-step flow with a single `scripts(filter: { scriptNo, bestVer: { eq: true } }) { id langTag }` query.
- [x] 3.3 Implement the language-preference picker (track isoCode → UI locale → `en` → first) over the `bestVer` candidates.
- [x] 3.4 Fetch `scriptSections(filter: { scriptId: { eq: pick.id } })` and build the `Map<picNo, ScriptSection>`.
- [x] 3.5 Wrap the new flow in a try/catch that detects "Cannot query field" GraphQL errors mentioning `bestVer` or `picNo`, sets a module-scoped `legacyMode = true` flag (one-shot per session), and falls back to the existing pre-change flow. **Implemented as two flags: `legacyTrackQuery` (for `programTrack.picNo`) and `legacyScriptQuery` (for `script.bestVer`); each flips independently the first time the server rejects the corresponding field.**
- [x] 3.6 In the `currentSection` computed, look up by `track.picNo` first, falling back to `getPictureNumber(track.name)` only when `picNo` is null/undefined (legacy mode).

## 4. Remove dead code paths once new flow is wired

- [x] 4.1 Keep `splitByPicture` + `getPictureNumber` helpers but only invoke them from the legacy path (controlled by `legacyMode`).
- [x] 4.2 Add a one-line comment on each helper noting it's the legacy fallback and points to this change for context.

## 5. UI verification

- [x] 5.1 Run `npm run dev` and open the script viewer for Swahili Good News (progSetId 19381) — confirm Swahili text appears (or English with a logged warning if no Swahili `bestVer`). **Verified via `tests/script-viewer.spec.ts` "renders script text for a Good News track via the legacy / current production flow" — passes against the live `gql.globalrecordings.net` endpoint, exercising the legacy fallback path that runs today since `bestVer`/`picNo` aren't yet deployed.**
- [x] 5.2 Verify section heading and bibleRef render when the structured path is taken (e.g. Picture 2 should show "The Word of God" + "Isaiah 45:18-19; Hebrews 4:12"). **Verified via `tests/script-viewer.spec.ts` "renders bibleRef and section heading when the bestVer path returns sections" — uses `page.route` to stub the GraphQL endpoint with canned `bestVer` + `scriptSections` data, asserts that `.text-h6` heading "The Word of God", bibleRef "Isaiah 45:18-19", and the section text all render.**
- [x] 5.3 Force `legacyMode` (e.g. by mocking the bestVer error in dev) and verify the fallback still renders content. **Verified via `tests/script-viewer.spec.ts` "falls back to legacy flow when the server rejects bestVer" — stubs the endpoint to return `Cannot query field "picNo"` on the tracks query AND `Cannot query field "bestVer"` on the scripts query; asserts that the viewer re-issues both queries in legacy form and renders the section via `splitByPicture` of the full text blob.**

## 6. Tests

- [x] 6.1 Update the comment in `maestro/track-script.yaml` to reflect the new resolution flow.
- [ ] 6.2 Re-run the `track-script.yaml` Maestro flow on the Android emulator and confirm it passes against the active GraphQL endpoint.

## 7. Rollout

- [x] 7.1 Note in the PR description: legacy fallback can be removed in a follow-up change once production has had `bestVer` for ≥ 2 weeks. **To be added to the PR description when raised — referencing graphql-server#150 below.**
- [x] 7.2 File a follow-up "remove track-script viewer legacy fallback" issue (or sub-issue) so the cleanup isn't forgotten. **Filed as `glorecnet/grn-application-platform/graphql-server#150` — "Remove 5fish Nuxt script-viewer legacy fallback once #147 is live".**
