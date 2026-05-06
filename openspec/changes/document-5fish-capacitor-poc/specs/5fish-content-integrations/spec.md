## ADDED Requirements

### Requirement: Primary audio content comes from GRN

The app SHALL source GRN's own audio programs (languages, locations, programs, tracks, scripts, thumbnails, program/track metadata) from the GRN GraphQL endpoint. The primary audio content shown in search, browse, library, and program-detail flows MUST come from this source, not from Bible-service or Jesus Film integrations.

#### Scenario: Program page loads from GRN

- **WHEN** the user opens any program detail page
- **THEN** the program, track list, and scripts are fetched from the GRN GraphQL endpoint

#### Scenario: Search results come from GRN-sourced indexes

- **WHEN** the user performs a search
- **THEN** the candidate records are served from the bundled search indexes that were built against the GRN GraphQL endpoint

### Requirement: Jesus Film video is browsable and playable per language

The app SHALL integrate the Arclight API so that users can browse Jesus Film and related video content for a selected language and play each video with adaptive streaming where available. When a language has no Arclight-known content, the app MUST fall back to an English-language equivalent rather than showing an empty state.

#### Scenario: Browse videos in a language

- **WHEN** the user opens the Jesus Film list for a language that has Arclight content
- **THEN** the available videos are listed with their titles, durations, and thumbnails
- **Covered by:** `.5fish/maestro/jesusfilm.yaml`

#### Scenario: Play a Jesus Film video

- **WHEN** the user opens a video
- **THEN** the video plays using an adaptive (HLS) stream when one is available, and an MP4 stream otherwise
- **Covered by:** `.5fish/maestro/jesusfilm.yaml`, `.5fish/maestro/video-program.yaml`

#### Scenario: Language has no Arclight content

- **WHEN** the user opens the Jesus Film list for a language not recognised by Arclight
- **THEN** the app falls back to English content so the user is not shown an empty state

### Requirement: Subtitles are available for Jesus Film videos when Arclight provides them

When the Arclight API returns subtitle tracks for a video, the app SHALL make those subtitles selectable in the player and MUST allow the user to turn subtitles off.

#### Scenario: Select a subtitle language

- **WHEN** a video has subtitle tracks for multiple languages and the user opens the subtitle picker
- **THEN** the user can choose a subtitle language, and the selected subtitles display during playback

#### Scenario: Turn subtitles off

- **WHEN** subtitles are enabled and the user turns them off
- **THEN** no subtitles display, and the off state persists for the remainder of the video

### Requirement: Bible content is browsable and playable per language

The app SHALL integrate both the DBP (Bible Brain) and DBL (api.bible) services so that users can list Bible editions for a selected language, pick a book and chapter, read verse text, and play chapter audio. Bible editions from both services MUST be presented in a single merged list for the user.

#### Scenario: Browse Bibles in a language

- **WHEN** the user opens the Bible list for a language
- **THEN** editions from both DBP and DBL (where available) appear in a single list
- **Covered by:** `.5fish/maestro/bible-offline.yaml` (Scripture section appears on Spanish language page), `.5fish/maestro/bible-dbl.yaml` (DBL edition reachable for Luganda)

#### Scenario: Read and play a chapter

- **WHEN** the user selects a Bible edition, a book, and a chapter
- **THEN** the verse text renders, and a play control is available that plays the chapter audio
- **Covered by:** `.5fish/maestro/bible-dbl.yaml` (bible reader loads filesets, chapters, and verse text)

### Requirement: Bible-edition identifier determines which service is queried

Bible editions SHALL carry an identifier that unambiguously identifies which backing service provides that edition. Runtime code that fetches filesets, chapters, text, or audio for a given edition MUST dispatch to the correct service based on that identifier alone.

#### Scenario: Identifier routes to the correct service

- **WHEN** runtime code requests audio for a Bible edition
- **THEN** the request is sent to the service that actually hosts that edition, without the calling code having to pass service-specific flags

### Requirement: Bible integration tolerates one service being unavailable

When one of the two Bible services (DBP or DBL) is unreachable or returns an error, the app SHALL still return results from the other service. A single service outage MUST NOT blank the Bible list for a language that has content on the remaining service.

#### Scenario: One service unreachable

- **WHEN** the user opens the Bible list and one of DBP or DBL is unreachable
- **THEN** the list is populated with editions from the available service, and the unavailable service's failure is not surfaced as an app-level error

### Requirement: LUMO Gospel Film video is browsable and playable per language

The app SHALL integrate DBP's video-stream Bibles (LUMO and similar Gospel Films) so that users can browse and play scene-segmented Bible video for a selected language. LUMO editions MUST be presented alongside the Bible editions for the language (not treated as a separate top-level content type), because they are Bible-aligned video.

#### Scenario: LUMO edition appears on the language page

- **WHEN** the user opens the language page for a language that has LUMO video content in DBP
- **THEN** each available LUMO edition is listed with its title, as a "Gospel Films" entry alongside audio Bible editions
- **Covered by:** `.5fish/maestro/gospel-films.yaml`

#### Scenario: Play a LUMO passage

- **WHEN** the user opens a LUMO edition and selects a passage
- **THEN** the passage plays via adaptive (HLS) streaming, and its book/chapter/verse range is shown
- **Covered by:** `.5fish/maestro/gospel-films.yaml`

### Requirement: Bible chapter audio can be downloaded for offline playback

The app SHALL allow the user to download a Bible chapter's audio for offline playback. Once downloaded, the chapter audio MUST play from the local file and MUST NOT require a network connection.

#### Scenario: Download a chapter for offline playback

- **WHEN** the user taps the download control on a Bible chapter with the device online
- **THEN** the chapter audio is stored on the device and is marked as downloaded

#### Scenario: Offline playback of a downloaded chapter

- **WHEN** the user plays a previously-downloaded chapter with the device offline
- **THEN** playback starts and runs from the local file

### Requirement: Verse highlighting tracks audio position when the source provides timecodes

When the Bible service returns per-verse audio timecodes for a chapter, the audio player SHALL highlight the active verse in sync with playback position and SHALL auto-scroll the verse view to keep the active verse visible. When no timecodes are provided, the player MUST play audio without attempting verse sync.

#### Scenario: Synced playback with timecodes

- **WHEN** the user plays a chapter whose service provides verse timecodes, and playback progresses
- **THEN** the currently-playing verse is visually highlighted and scrolled into view

#### Scenario: Playback without timecodes

- **WHEN** the user plays a chapter whose service does not provide timecodes
- **THEN** audio plays normally and no verse is highlighted

### Requirement: External-content failures do not break the app

When any external content service (Arclight, DBP, DBL, or a Bible chapter's audio CDN) is unreachable, slow, or returns an error, the failure SHALL be contained to the affected surface and MUST NOT prevent the rest of the app (GRN content, search, downloads, playback of already-downloaded material) from functioning.

#### Scenario: Arclight unreachable

- **WHEN** the Arclight API is unreachable
- **THEN** home, search, program detail, library, and downloaded-content playback all continue to work; only Jesus Film surfaces show a service-level error

#### Scenario: All external Bible services unreachable

- **WHEN** both DBP and DBL are unreachable
- **THEN** Bible surfaces show a service-level error and the rest of the app continues to work
