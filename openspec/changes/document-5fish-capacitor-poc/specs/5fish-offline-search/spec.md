## ADDED Requirements

### Requirement: Search works with no network after first launch

The 5fish app SHALL allow the user to search all configured datasources (languages, locations, programs) without any network connection, from the first launch of the installed app onward. Search indexes MUST be shipped inside the application bundle so that no HTTP fetch is required to make search usable.

#### Scenario: Fresh install, airplane mode, first launch

- **WHEN** the user installs the app, enables airplane mode, and launches the app for the first time
- **THEN** they can enter a search term and receive results across all datasources that were bundled at build time
- **Partially covered by:** `.5fish/maestro/search-language-navigate.yaml` (searching returns language/location/program results). The airplane-mode precondition is not exercised by an automated test — verified manually.

#### Scenario: Search after WebView restart offline

- **WHEN** the user has used the app before, the device is offline, and the OS kills and re-creates the WebView
- **THEN** search continues to function against the bundled indexes with no network access

### Requirement: Bundled index path overrides server-backed loading

When `gapSearch.bundledIndexPath` is set in Nuxt runtime config, the search runtime SHALL load indexes from that path and MUST NOT call the `/api/index` or `/api/index/:name` server endpoints. When `bundledIndexPath` is unset, the runtime SHALL fall back to the server-backed loading path used by non-Capacitor GAP apps.

#### Scenario: Mobile app boots with bundled indexes

- **WHEN** `bundledIndexPath` is `/indexes` and the app loads
- **THEN** the search runtime requests `/indexes/<name>.bin` for each datasource and does not issue any `/api/index*` request

#### Scenario: Server-backed GAP app boots

- **WHEN** `bundledIndexPath` is unset and the app loads
- **THEN** the search runtime calls `POST /api/index` for checksums and `GET /api/index/:name` for index bodies as before

### Requirement: Bundled indexes load intact on every supported platform

Bundled index assets SHALL load at runtime with the same bytes that were written at bundle time, on all supported build targets (Android native, iOS native, PWA, dev server). Platform-specific packaging (APK compression, asset compilation, service-worker caching) MUST NOT corrupt, truncate, or transparently transform the bundled index payload.

#### Scenario: Bundled index loads on Android

- **WHEN** the Android APK is built and installed, and the app requests a bundled index at runtime
- **THEN** the fetched bytes match the bytes produced by the bundling step

#### Scenario: Bundled index loads on iOS

- **WHEN** the iOS app is built and installed, and the app requests a bundled index at runtime
- **THEN** the fetched bytes match the bytes produced by the bundling step

#### Scenario: Bundled index loads on PWA

- **WHEN** the PWA build is served and the service worker has cached static assets
- **THEN** bundled indexes are served to the app with the same bytes as the bundled originals

### Requirement: Bundled indexes are not cached in IndexedDB

Bundled indexes SHALL be fetched fresh on each worker boot and MUST NOT be cached to IndexedDB. Only server-backed indexes (which carry a `crc32c` checksum) are eligible for IndexedDB caching. Bundled indexes have no authoritative checksum at runtime, and app updates that ship newer indexes must not be shadowed by stale cached bytes.

#### Scenario: App update ships new bundled index

- **WHEN** the user installs an app update that includes a modified `languages.bin`
- **THEN** the next launch loads the new bytes from the bundle, not an older version from IndexedDB

#### Scenario: Server-backed index with matching checksum

- **WHEN** `bundledIndexPath` is unset, the server returns checksum X, and IndexedDB already holds data tagged with checksum X
- **THEN** the worker loads from IndexedDB and skips the network fetch

### Requirement: Datasource list is identical across platforms

The Capacitor, PWA, and dev-server builds of 5fish SHALL use the same set of datasources (defined in `.5fish/config/gapSearch.config.ts`) so that a user searching on mobile and a user searching on the web see the same result types for the same query. Per-platform datasource divergence MUST NOT be introduced without a corresponding spec change.

#### Scenario: Same query on web and native

- **WHEN** the same search term is entered on `fivefish.org` (PWA) and on the installed native app, both online
- **THEN** both surfaces return the same set of datasource types (languages, locations, programs) as candidates, with results ranked by the same scoring rules

### Requirement: Datasources remain searchable when one fails to load

If one datasource index fails to load (corrupt file, missing asset, worker crash), the app SHALL mark that datasource as errored and continue to serve search over the remaining successfully-loaded datasources. A single datasource failure MUST NOT prevent the user from searching the others.

#### Scenario: One bundled index missing

- **WHEN** `locations.bin` is missing from the bundle but `languages.bin` and `programs.bin` load successfully
- **THEN** search returns results from languages and programs, and the locations datasource is recorded as in an error state

### Requirement: Protected datasources are excluded when unauthenticated

When a datasource is declared `protected: true`, the search runtime SHALL load it only for authenticated users. The 5fish POC disables auth (`gapAuth.isEnabled: false`), so in 5fish every bundled datasource MUST be declared `protected: false`; bundling a protected datasource into an anonymous-only app is a misconfiguration.

#### Scenario: Unauthenticated app skips protected datasources

- **WHEN** auth status is `unauthenticated` and a datasource has `protected: true`
- **THEN** the runtime does not attempt to load that datasource's index

#### Scenario: 5fish datasources are unprotected

- **WHEN** the 5fish app loads its datasource config
- **THEN** every declared datasource has `protected: false`
