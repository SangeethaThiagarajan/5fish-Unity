## ADDED Requirements

### Requirement: Bundled thumbnails render offline from first launch

The 5fish mobile build SHALL ship a set of bundled thumbnail images so that every surface that displays a thumbnail — home, region browse, language page, program page, library, downloads, now-playing — renders its images from the bundle when the device is offline. A user on a fresh install with no network connection MUST see thumbnails, not broken image placeholders, on the screens reachable by the bundled search indexes.

#### Scenario: Thumbnails visible in airplane mode on first launch

- **WHEN** the user installs the app, enables airplane mode, and launches it for the first time
- **THEN** home-screen region tiles, search-result rows, language-page and program-page headers all display their thumbnails

#### Scenario: Thumbnail for a bundled search result

- **WHEN** the user searches for a language that appears in the bundled search index
- **THEN** each result row displays its thumbnail without issuing a network request

### Requirement: Thumbnail URLs are redirected to bundled copies transparently

The app SHALL intercept `thumbUrl` values coming from GraphQL responses or bundled search indexes and rewrite them to a locally-bundled path when a local copy is available. Pages that render thumbnails MUST NOT need to know whether a given URL is remote or local; the redirection is a single shared concern and not repeated per page.

#### Scenario: Remote thumbUrl with a bundled local copy

- **WHEN** a page renders a `thumbUrl` value that has a local mapping
- **THEN** the `<img>` element receives the local `/thumbs/<hash>.<ext>` path instead of the remote URL

#### Scenario: Remote thumbUrl with no bundled local copy

- **WHEN** a page renders a `thumbUrl` that is not present in the local mapping
- **THEN** the `<img>` element receives a resolvable remote URL and the image loads when the device has network

#### Scenario: Page code is unaware of redirection

- **WHEN** a new page is added that displays a `thumbUrl`
- **THEN** it uses the same shared resolver that all other pages use, and does not re-implement the local/remote decision

### Requirement: Bundled thumbnails cover all images referenced by bundled indexes

The bundling process SHALL emit a local thumbnail for every `thumbUrl` that appears in any bundled search index. There MUST NOT be a record in a bundled index whose thumbnail would only be available over the network.

#### Scenario: Coverage after a bundling run

- **WHEN** the thumbnail bundling step completes for a given set of datasources
- **THEN** for every `thumbUrl` present in the bundled indexes, there exists a corresponding file under the bundled thumbnail directory

### Requirement: Thumbnail bundle is deterministic and deduplicated

Thumbnails SHALL be named by a content-derived identifier so that two records sharing the same remote thumbnail reference resolve to the same local file. Re-running the bundling step against unchanged source data MUST produce the same filenames.

#### Scenario: Two records share one thumbnail

- **WHEN** two different programs reference the same remote `thumbUrl`
- **THEN** the bundle contains exactly one local thumbnail file, and both records' mappings point to it

#### Scenario: Re-run with unchanged source

- **WHEN** the thumbnail bundling step runs twice against unchanged remote content
- **THEN** the bundled filenames in the second run match those of the first run

### Requirement: App update ships the latest thumbnail bundle

Bundled thumbnails SHALL be regenerated as part of each app build that intends to ship updated content. When a user installs an app update, the thumbnails for any new or changed records in the bundled indexes MUST be present in the new bundle.

#### Scenario: New languages added to the bundled index

- **WHEN** the bundled index for a new app version adds records that did not exist in the previous version
- **THEN** the thumbnail bundle for that app version contains local images for those new records' `thumbUrl` values

### Requirement: Thumbnail mapping load does not block rendering

Pages that reference bundled thumbnails SHALL render and paint before the thumbnail mapping has finished loading. Loading the mapping MUST be a background task; a page that renders before the mapping is ready MUST still paint, falling back to the remote URL for any image it cannot yet resolve locally.

#### Scenario: First paint before mapping is ready

- **WHEN** a page renders on the very first app launch and the thumbnail mapping has not yet finished loading
- **THEN** the page paints its image elements using remote URLs and does not wait for the mapping to become available

#### Scenario: Subsequent renders after mapping is ready

- **WHEN** the mapping has finished loading and a page re-renders a thumbnail
- **THEN** the image element resolves to its local bundled path
