## ADDED Requirements

### Requirement: User can play, pause, and stop a track

The app SHALL allow the user to play, pause, and stop any audio track on any program page. The play/pause state MUST be reflected in the UI of both the program page and the persistent mini-player.

#### Scenario: Play a track

- **WHEN** the user taps a track's play control
- **THEN** audio playback begins, and both the program page and mini-player show the playing state
- **Partially covered by:** `.5fish/maestro/program-playback.yaml` (navigates to program and taps play; does not assert on mini-player state)

#### Scenario: Pause and resume

- **WHEN** the user pauses a playing track and then resumes it
- **THEN** playback pauses at the current position and resumes from the same position

#### Scenario: Stop playback

- **WHEN** the user stops playback
- **THEN** playback ends, the current track is cleared, and the mini-player disappears

### Requirement: Persistent mini-player is visible on every screen during playback

While any track is playing or paused, the app SHALL display a persistent mini-player that is visible above the bottom navigation on every screen. Tapping the mini-player MUST navigate the user to the currently-playing program page.

#### Scenario: Mini-player persists across navigation

- **WHEN** a track is playing and the user navigates between home, search, library, and a language page
- **THEN** the mini-player remains visible on each screen

#### Scenario: Tap mini-player to return to program

- **WHEN** the user taps the mini-player while a track is playing
- **THEN** the app navigates to the currently-playing program's page

### Requirement: Audio continues to play when the app is backgrounded

On native builds, audio playback SHALL continue when the user sends the app to the background, locks the device, or switches to another app. Background playback MUST continue through a native playback mechanism that does not require the WebView to remain active.

#### Scenario: Playback survives app backgrounding

- **WHEN** the user starts playback and sends the app to the background
- **THEN** audio continues playing without interruption

#### Scenario: Playback survives screen lock

- **WHEN** the user starts playback and locks the device
- **THEN** audio continues playing

### Requirement: Lock-screen and notification controls operate playback

While audio is playing, the app SHALL expose standard system media controls (lock screen, notification shade, Bluetooth headset buttons) that can play, pause, skip to the next track, and skip to the previous track. These controls MUST operate the same underlying playback state that the in-app UI operates.

#### Scenario: Pause from lock screen

- **WHEN** the user taps pause on the lock-screen media controls while audio is playing
- **THEN** playback pauses, and the in-app UI reflects the paused state when the user returns to the app

#### Scenario: Next track from notification

- **WHEN** the user taps "next" on the notification media controls
- **THEN** the app advances to the next track in the current program

#### Scenario: Headset button

- **WHEN** the user presses play/pause on a connected Bluetooth headset
- **THEN** playback toggles

### Requirement: Now-playing metadata appears in system media surfaces

When a track is loaded for playback, the app SHALL publish the track's title, program name, language name, and artwork (thumbnail) to the device's system media surfaces so they appear on the lock screen, notification, and any connected media displays.

#### Scenario: Lock screen shows track metadata

- **WHEN** a track is playing
- **THEN** the lock screen shows the track title, program and language information, and the program's artwork

### Requirement: Playback advances to the next track automatically

When a track finishes playing, the app SHALL automatically begin playback of the next track in the same program, if one exists. When the last track finishes, playback ends and the mini-player clears.

#### Scenario: Auto-advance within a program

- **WHEN** a non-last track finishes playing
- **THEN** the next track in the program begins playing without user interaction

#### Scenario: End of program

- **WHEN** the last track in a program finishes playing
- **THEN** playback ends, the current track is cleared, and the mini-player disappears

### Requirement: User can skip forward and backward, and seek within a track

The app SHALL allow the user to skip to the next track, skip to the previous track, seek forward 10 seconds, and seek backward 10 seconds — both from the in-app UI and from system media controls.

#### Scenario: Skip forward

- **WHEN** the user triggers "next track" from any surface
- **THEN** the next track in the program begins playing

#### Scenario: Skip backward

- **WHEN** the user triggers "previous track" from any surface
- **THEN** the previous track in the program begins playing

#### Scenario: Seek within track

- **WHEN** the user triggers "seek back 10s" at a position greater than 10s from the start
- **THEN** playback resumes from a position 10 seconds earlier

### Requirement: User can change playback speed

The app SHALL allow the user to select among a set of playback speeds that includes at minimum 0.5×, 0.75×, 1×, 1.25×, 1.5×, and 2×. The selected speed MUST apply to the currently playing track and persist as the default for subsequent tracks within the session.

#### Scenario: Change speed during playback

- **WHEN** the user selects a new playback speed while a track is playing
- **THEN** the current track's playback rate changes immediately to the selected speed

#### Scenario: New track inherits session speed

- **WHEN** the user changes speed, the track auto-advances to the next track
- **THEN** the next track plays at the speed the user selected

### Requirement: Downloaded tracks play from the local file; others stream

When the user plays a track, the app SHALL use the local downloaded file if one is available for that track, and otherwise stream from the remote audio URL. If a local-file attempt fails for any reason, the app MUST fall back to streaming rather than surfacing an error to the user while the network is available.

#### Scenario: Local file plays when downloaded

- **WHEN** the user plays a track that has been downloaded
- **THEN** the local file is used as the playback source

#### Scenario: Stream when not downloaded

- **WHEN** the user plays a track that has not been downloaded, with the device online
- **THEN** the remote audio URL is used as the playback source

#### Scenario: Fall back to stream when local playback fails

- **WHEN** a local file exists but fails to play for any reason, and the device has network
- **THEN** the app retries playback using the remote audio URL, without surfacing the local failure to the user

### Requirement: Now-playing state survives in-app navigation

The identity of the currently-playing (or last-played) track SHALL persist across page navigations within the app. Moving away from a program page MUST NOT clear the mini-player or lose the current track.

#### Scenario: Navigate away and back

- **WHEN** a track is playing and the user navigates to the library and then back to the program page
- **THEN** the program page reflects the currently-playing track, and playback has not been interrupted

#### Scenario: Full-page navigation (native SSG)

- **WHEN** playback is active and a navigation causes a full-page reload of the WebView
- **THEN** the mini-player and now-playing state remain visible and correct after the reload
