## ADDED Requirements

### Requirement: User can download tracks for offline playback

The app SHALL allow the user to download any audio track in a program to the device, so that the track can be played back later without a network connection. Downloads MUST be available at two granularities: a single track, or all tracks in a program as a single action.

#### Scenario: Download a single track

- **WHEN** the user taps the download control on an individual track
- **THEN** the track's audio file is stored on the device and becomes available for offline playback

#### Scenario: Download all tracks in a program

- **WHEN** the user taps "Download all" on a program
- **THEN** every track in that program is queued for download, and each becomes available for offline playback as it completes
- **Covered by:** `.5fish/maestro/download-flow.yaml` (native); `.5fish/tests/web-app.spec.ts` → _download program tracks via OPFS and verify in Downloads page_ (PWA)

### Requirement: Downloaded tracks play back from the local file without network

Once a track is downloaded, playback SHALL read from the local file and MUST NOT require network access. When a track is not downloaded, playback falls back to streaming from the remote URL.

#### Scenario: Play downloaded track offline

- **WHEN** the user plays a track that has been fully downloaded, with the device offline
- **THEN** playback starts and runs to completion using the local file

#### Scenario: Play non-downloaded track with network

- **WHEN** the user plays a track that has not been downloaded, with the device online
- **THEN** playback streams from the remote audio URL

#### Scenario: Play non-downloaded track offline

- **WHEN** the user plays a track that has not been downloaded, with the device offline
- **THEN** playback does not start, and the user is not left in a misleading "loading forever" state

### Requirement: Downloads survive WebView process kills

A download that has been initiated SHALL be recorded in durable on-device storage that survives the WebView JavaScript context being killed by the operating system. When the app is reopened after an OS-triggered kill, the app MUST still know which tracks had been downloaded for which programs.

#### Scenario: App is killed mid-browse after a completed download

- **WHEN** the user downloads a program, navigates around, the OS kills the WebView, and the user relaunches the app
- **THEN** the downloaded tracks are still recognized as downloaded, appear in the library, and play from the local file

#### Scenario: Durable record and filesystem agree

- **WHEN** the app is relaunched after a WebView kill
- **THEN** every track that the durable record claims is downloaded is actually present on the filesystem, and vice versa — orphaned records or orphaned files MUST be reconciled

### Requirement: Downloads continue while the app is backgrounded

When the user sends the app to the background (or the WebView is suspended by the OS) during an in-progress download, the download SHALL continue on native builds, using a native background-capable download mechanism rather than a JS-only fetch. On the web (PWA) build, this behavior is best-effort and bounded by browser lifecycle rules.

#### Scenario: Download completes while app is backgrounded (native)

- **WHEN** the user starts a download on a native build and immediately sends the app to the background
- **THEN** the download completes in the background and is available for offline playback on return to the foreground
- **Covered by:** `.5fish/maestro/download-background.yaml`, `.5fish/maestro/download-all-language-background.yaml`

#### Scenario: Foreground resume reflects background progress

- **WHEN** the user returns to the foreground after one or more downloads completed while the WebView was suspended
- **THEN** within a short interval, the UI state reflects those completions without the user taking any action
- **Covered by:** `.5fish/maestro/download-all-language-background.yaml` (launches app → downloads → `pressKey: Home` → waits in background → `launchApp` → asserts Sasak appears on Downloads page)

### Requirement: Download status recovers correctly after app relaunch

If the app is relaunched while downloads are still in progress or were interrupted, the app SHALL reconcile each download's state against both the durable record and the filesystem. Downloads that completed while the app was dead MUST be shown as complete. Downloads that were mid-flight MUST be shown in their true current state (in progress, complete, or failed) — not left permanently stuck as "downloading".

#### Scenario: Download completed while app was dead

- **WHEN** the app is relaunched and a track's file is present on the filesystem
- **THEN** that track is shown as downloaded, regardless of what state it was in when the app was last killed

#### Scenario: Download was mid-flight when app was killed

- **WHEN** the app is relaunched, a track was marked "downloading" at kill time, and the native downloader can report its current state
- **THEN** the UI shows the track's current real state (still running, complete, or failed) rather than a stuck "downloading" indicator

#### Scenario: Download was mid-flight and no record survives

- **WHEN** the app is relaunched, a track was marked "downloading" at kill time, and no native downloader task is tracked anymore, and no file is present
- **THEN** the track is marked as failed so the user can retry

### Requirement: Downloaded content is removable

The user SHALL be able to remove downloaded content, both per-track (via the program page controls) and per-program (via a confirmed "remove download" action). After removal, the local files MUST be deleted, the durable record MUST be updated, and the UI MUST reflect the removed state immediately.

#### Scenario: Remove a full program's downloads

- **WHEN** the user confirms "remove download" on a program whose tracks are downloaded
- **THEN** all of that program's local audio files are deleted, its record is removed from the durable store, and the program is no longer listed as downloaded
- **Covered by:** `.5fish/maestro/remove-download.yaml`

#### Scenario: Removed download is gone after relaunch

- **WHEN** the user removes a download and then the app is killed and relaunched
- **THEN** the program is still not listed as downloaded, and its files are still not on the filesystem

### Requirement: Download works on both native and web targets

The download capability SHALL work on native (Android, iOS) and on the PWA, using whatever persistent storage mechanism each platform provides. The same composable API MUST be used by page code on both targets; platform differences in storage or background-capability MUST NOT leak into page code.

#### Scenario: PWA download using browser-provided persistent storage

- **WHEN** the PWA is used on a browser that exposes a persistent storage mechanism with sufficient quota
- **THEN** the user can download a track, and it plays back offline from that storage
- **Covered by:** `.5fish/tests/web-app.spec.ts` → _OPFS download stores and retrieves audio track_, _download program tracks via OPFS and verify in Downloads page_

#### Scenario: Page code does not branch on platform

- **WHEN** a page initiates a download or asks whether a track is downloaded
- **THEN** it does so through the shared download composable, and not through platform-specific branches

### Requirement: The "My Library" reflects actual downloaded state, not intended state

The "My Library" and "Downloads" surfaces SHALL show programs and tracks whose files actually exist on the device. A program that was queued for download but whose files were deleted, lost to a failed download, or removed by storage pressure MUST NOT appear as downloaded.

#### Scenario: Library after a partially failed program download

- **WHEN** some tracks of a program downloaded successfully and others failed
- **THEN** the library shows the program as having the successfully-downloaded tracks available, and does not misrepresent the failed tracks as complete

#### Scenario: Library after external file deletion

- **WHEN** the OS or user has deleted app data such that previously-downloaded files are gone
- **THEN** the library no longer shows those tracks as downloaded after the next reconciliation pass

### Requirement: User has control over when downloads use cellular data

The app SHALL expose a user-visible setting to restrict downloads to Wi-Fi only. When that setting is enabled, downloads MUST NOT proceed over a cellular connection.

#### Scenario: Wi-Fi-only setting honored

- **WHEN** the user has enabled the "Wi-Fi only" download setting and the device is on cellular
- **THEN** new downloads do not start (or, if already queued, do not transfer) until a Wi-Fi connection is available

#### Scenario: Wi-Fi-only setting disabled

- **WHEN** the user has disabled the "Wi-Fi only" download setting
- **THEN** downloads proceed over whichever network is available
