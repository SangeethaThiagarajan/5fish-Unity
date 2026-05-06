## ADDED Requirements

### Requirement: Track-to-script resolution uses authoritative track fields

The script viewer SHALL resolve a `programTrack` to its matching `scriptSection` row using the track's `picNo` and `scriptNo` fields and the script's `bestVer` flag — without inspecting the track name or applying client-side text segmentation.

#### Scenario: Track with picNo resolves to single section

- **GIVEN** a `programTrack` with `scriptNo: "395"`, `langNo: 3090`, `picNo: 2`
- **AND** a `script` row exists with `(scriptNo: "395", langTag: "sw", bestVer: true)` whose `scriptSections` contains a row with `picNo: 2`
- **WHEN** the user opens the script viewer for that track
- **THEN** the viewer renders the text of the `picNo: 2` section
- **AND** the viewer does NOT call any "split by Picture N" client-side regex

#### Scenario: Track without picNo renders unsegmented script

- **GIVEN** a `programTrack` with `scriptNo: "395"` and `picNo: null`
- **AND** a canonical script for that scriptNo exists with sections
- **WHEN** the user opens the script viewer for that track
- **THEN** the viewer renders the concatenated text of all sections in `picNo` order

### Requirement: Language preference prefers the track's native language

When choosing among `bestVer` script candidates for a given `scriptNo`, the viewer SHALL prefer, in order:

1. The script whose `langTag` matches the track's language (resolved from `programTrack.langNo` to ISO via the `language` type's `isoCode` field).
2. The script whose `langTag` matches the user's UI locale (`navigator.language` first segment).
3. The script whose `langTag` is `"en"`.
4. The first remaining `bestVer: true` script.

#### Scenario: Swahili track shows Swahili script when available

- **GIVEN** the user is listening to a Swahili Good News track (`langNo: 3090`, isoCode `sw`)
- **AND** a script with `(scriptNo: "395", langTag: "sw", bestVer: true)` exists
- **WHEN** they open the script viewer
- **THEN** the viewer fetches and renders the Swahili script's section for the track's `picNo`

#### Scenario: Falls back to UI locale when track-language script is missing

- **GIVEN** the track's `langNo` resolves to `isoCode: "kqf"` for which no `bestVer` script exists
- **AND** the user's UI locale is `fr` and a `(scriptNo, langTag: "fr", bestVer: true)` script exists
- **WHEN** they open the script viewer
- **THEN** the viewer renders the French script

#### Scenario: Falls back to English when neither track-language nor UI-locale script exists

- **GIVEN** no `bestVer` script exists for the track's `langTag` or the user's UI locale
- **AND** a `(scriptNo, langTag: "en", bestVer: true)` script exists
- **WHEN** they open the script viewer
- **THEN** the viewer renders the English script

### Requirement: Section heading and Bible reference render alongside script text

The viewer SHALL render the matching `scriptSection.name` as a heading (when non-empty) and `scriptSection.bibleRef` as a caption (when non-empty), in addition to `scriptSection.text`.

#### Scenario: Heading and bibleRef visible on supported scripts

- **GIVEN** the resolved section has `name: "The Word of God"`, `bibleRef: "Isaiah 45:18-19; Hebrews 4:12"`, and non-empty `text`
- **WHEN** the viewer renders the section
- **THEN** the user sees the heading "The Word of God"
- **AND** the user sees the bible reference "Isaiah 45:18-19; Hebrews 4:12"
- **AND** the user sees the section text below them

#### Scenario: Empty heading or bibleRef does not render an empty element

- **GIVEN** the resolved section has empty `name` and empty `bibleRef`
- **WHEN** the viewer renders the section
- **THEN** the user sees only the section text, with no empty heading or empty caption space above it

### Requirement: Viewer degrades gracefully when GraphQL endpoint lacks new fields

While the GraphQL server rollout of `bestVer` and `programTrack.picNo` is in progress, the viewer SHALL detect a "Cannot query field" GraphQL validation error from the new query and fall back to the previous resolution flow (pick first matching `langTag`, fetch sections, last-resort regex split of `scripts.text`) so users continue to see script content.

#### Scenario: Fallback engages when bestVer is not yet exposed

- **GIVEN** the GraphQL endpoint returns a validation error containing "Cannot query field \"bestVer\""
- **WHEN** the viewer attempts to fetch a script
- **THEN** the viewer retries using the legacy resolution path
- **AND** the user sees script content for the same track they would have seen before this change

#### Scenario: Fallback engages when programTrack.picNo is not yet exposed

- **GIVEN** the GraphQL endpoint returns a validation error containing "Cannot query field \"picNo\"" on `programTrack`
- **WHEN** the viewer attempts to render the section for a track
- **THEN** the viewer derives the picture number from the track name as before
- **AND** the user sees the matching section
