# 5fish Android App - Comprehensive Feature Catalog

**Package:** `net.globalrecordings.fivefishv2`
**Purpose:** Reference for building the equivalent Capacitor (iOS/Android) app

---

## Navigation Structure

```
Permissions → Splash → Launch Router
  → Discover (HOME)
      ├── Global Search (languages + locations, voice input, filters)
      ├── Browse Countries (list + map)
      │   └── Browse Languages (within country)
      │       └── Language Info
      │           ├── Program Detail → Track Script, Track Detail
      │           ├── GRN Video Detail → Video Player
      │           ├── Jesus Film Detail → Video Player
      │           └── Bible Viewer → Chapter Picker, Bible Info, Bible Downloads
      ├── Recently Played Programs
      └── Nearby Language Chips
  → My Library
      ├── Pinned/Favorite Languages + Programs
      ├── Grid/List/Text views
      ├── Sort: Language, Title, Recent, Favourites, Type
      └── Multi-select batch operations (delete, share)
  → More
      ├── Settings
      ├── Download Manager
      ├── Import Audio
      ├── Share App
      ├── Help (FAQ, Tutorial)
      ├── About
      ├── Contact (regional GRN office)
      └── Send Feedback (with screenshot annotation)
```

---

## Screens/Activities (47 total)

### A. App Startup

| Screen               | Purpose                                                             |
| -------------------- | ------------------------------------------------------------------- |
| PermissionsActivity  | Entry point, requests location + notification permissions           |
| SplashscreenActivity | Database setup, migration, version check, animated splash           |
| LaunchActivity       | Headless router, clears stack, launches home or notification target |

### B. Discovery / Browse

| Screen               | Purpose                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| IntroV2Activity      | HOME screen - search box, language chips, country chips, recently played, bottom nav                                                 |
| SearchActivity       | Global unified search - languages + locations, voice input, filter chips (continents/regions/countries/languages), phonetic matching |
| FindCountryActivity  | Browse countries alphabetically with flags, section index, map button                                                                |
| FindLanguageActivity | Browse languages within a country, content type icons, phonetic search                                                               |
| MapCountriesActivity | Google Maps view for selecting a country, custom info windows                                                                        |
| LanguageInfoActivity | Language detail - alternate names, countries, audio sample, links to programs                                                        |

### C. Program/Content Detail

| Screen                 | Purpose                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------ |
| ProgramDetailActivity  | GRN audio program detail - track list, download controls, play/download/delete/share |
| TrackDetailActivity    | Single track detail - title, duration, size, bible reference                         |
| TrackScriptActivity    | Track scripts (text) with ViewPager, swipe between tracks                            |
| GrnVideoDetailActivity | GRN video program detail with Cast support                                           |
| JFVideoDetailActivity  | Jesus Film video detail, Arclight API, multiple formats                              |
| DbpVideoDetailActivity | DBP video bible (LUMO Gospels), book/chapter selection                               |

### D. Bible Viewer

| Screen                   | Purpose                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| DbpViewerActivity        | Full bible reader/player - synchronized audio-text, verse highlighting, custom fonts, Cast |
| DbpChapterPickerActivity | Book and chapter navigation                                                                |
| DbpInfoActivity          | Bible copyright and metadata                                                               |
| DbpDownloadsActivity     | Per-book/chapter download management                                                       |

### E. Audio Playback

| Screen                        | Purpose                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------- |
| ActivityBase                  | Persistent bottom drawer player on all screens - contracted mini player + expanded full player |
| PlayerFullScreenActivity      | Full-screen player with track pictures, controls, popup menu                                   |
| ExpandedMediaControlsActivity | Google Cast expanded controller                                                                |

### F. Video Playback

| Screen                   | Purpose                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| VideoMediaPlayerActivity | ExoPlayer (Media3) video player - local + streaming, preview thumbnails |

### G. Downloads

| Screen                          | Purpose                                                       |
| ------------------------------- | ------------------------------------------------------------- |
| DownloadManagerActivity         | Manage all downloads - progress, pause/resume, cancel, delete |
| DownloadLanguageActivity        | Download all audio for a language as zip                      |
| Download3gpFileAndShareActivity | Download 3gp video and share                                  |

### H. My Library

| Screen               | Purpose                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------- |
| MyLibraryActivity    | Pinned languages/programs, multiple views (grid/list/text), sort/group, multi-select batch ops |
| LocalLibraryActivity | Content from GRN WiFi hotspot                                                                  |

### I. Sharing

| Screen           | Purpose                                      |
| ---------------- | -------------------------------------------- |
| AppShareActivity | Share app via Bluetooth/nearby or store link |
| QrCodeActivity   | Generate QR code for program URL             |

### J. Settings

| Screen                           | Purpose                                                                          |
| -------------------------------- | -------------------------------------------------------------------------------- |
| SettingsActivity                 | UI language, audio/image quality, download networks, storage location, analytics |
| ChangeAudioFilesLocationActivity | Move audio between internal/external storage                                     |
| ChooseDirectoryActivity          | File/directory picker                                                            |

### K. Help & Support

| Screen               | Purpose                                             |
| -------------------- | --------------------------------------------------- |
| HelpActivity         | Help hub - FAQ, tutorial, online help               |
| HelpTutorialActivity | Swipeable tutorial slides                           |
| HelpFAQActivity      | Expandable FAQ list                                 |
| AboutActivity        | App version, diagnostics, API status, network info  |
| ContactActivity      | Regional GRN office contact info                    |
| SendFeedbackActivity | Email feedback with screenshot capture + annotation |
| RateAppActivity      | In-app review prompt (after 5th launch)             |

### L. Other

| Screen                    | Purpose                                                  |
| ------------------------- | -------------------------------------------------------- |
| AppUpgradeActivity        | Self-update for non-Play-Store distributions             |
| ImportActivity            | Import GRN audio from device storage via ID3 tags        |
| ProcessImportFileActivity | Process imported zip files                               |
| HotspotChangeoverActivity | Detect/configure GRN WiFi hotspot                        |
| Track404ResolverActivity  | Recovery when download URLs change                       |
| DeepLinkHandlerActivity   | Handle deep links (5fish://, https://fivefish.org, etc.) |

---

## Services

### PlaybackService

- Foreground service with `mediaPlayback` type
- Android MediaPlayer-based audio playback
- Playlist support (PlayableList)
- Controls: play, pause, stop, seek, skip forward/backward, next/previous, speed
- Audio focus management (pause for calls, duck for notifications)
- MediaSession integration (lock screen, Bluetooth, headset buttons)
- Notification with playback controls
- Local file and streaming playback
- Broadcasts: CHANGE, CLOSE, UPDATE, ERROR

### DownloadService

- Background service with queue
- Sequential download processing
- Per-track and per-program progress broadcasting
- Auto-pause: slow network, low disk space, network disconnection
- Network monitoring (5-second interval)
- Retry with delay after timeout
- Download types: GrnAudioFile, GrnVideoFile, JfVideoFile, DbpV2AudioFile, DblAudioFile, DbpV4AudioFile
- Foreground notification with progress

---

## Data Models

### LanguageDataType

- languageName, languageId, phoneticCode1/2
- Content flags: hasGrn, hasJf, hasDbp, hasDbl, hasGrnAudio, hasGrnVideo, hasDbpVideo
- numPrograms, hasAudioSample

### LocationDataType

- locationName, countryCode, locationId
- locationType (1=continent, 2=region, 3=country)

### ProgramDataType

- programName, programId, orgId, programTypeId/Description
- languageId, languageName, languageNames, numLanguages
- downloaded flag, numTracksInProgram, numTracksDownloaded
- programSize, programDuration
- URL construction: setPath, setPrefix, setSuffix
- ProgramClass enum: GRNProgram, JFProgram, DBPVideoProgram, BibleProgram
- videoId (YouTube), jfMediaComponentId, videoFormats

### TrackDataType

- trackId, trackTitle, trackBibleRef
- trackAudioUrl, trackAudioFileName
- trackDuration, trackSize (with quality variants)
- trackPictureFileName, trackScript
- trackDownloaded flag

### TrackPictureDataType

- pictureFileName, percentageOfTrackDuration
- Used for flipchart-style image sequences during playback

### Playable (for PlaybackService)

- resourceUrl (stream), localPath (downloaded file)
- Program/language/track metadata for notification display

### Downloadable (for DownloadService)

- sourceUrl, destinationFilePath, expectedFileSize
- Status enum: None, NotDownloaded, BeingDownloaded, Error, Success, Cancelled

---

## Key Features to Replicate

### Priority 1 - Core Features

- [x] Browse by region/country/language
- [x] Search (text-based)
- [x] Audio playback with controls
- [x] Lock screen / notification controls
- [x] Skip next/previous
- [x] Seek forward/backward
- [x] Background playback
- [x] Track download (per track + per program)
- [x] Bottom navigation (Discover, Search, More)
- [x] Theme toggle
- [ ] Play from downloaded file (local) when available
- [ ] Offline mode (play downloaded content without internet)
- [ ] My Library / Favorites (pin languages, view downloaded programs)
- [ ] Download manager (view/manage all downloads)
- [ ] Auto-advance to next track ✓ (already implemented)

### Priority 2 - Important Features

- [ ] Language info page (alternate names, countries, audio sample)
- [ ] Program description display
- [ ] Track scripts / text display
- [ ] Video playback (GRN video, Jesus Film)
- [ ] Settings page (audio quality, download network restrictions, storage)
- [ ] Deep linking (5fish://, https://fivefish.org URLs)
- [ ] Share program (QR code, link)
- [ ] Recently played programs on home screen
- [ ] Nearby language suggestions (via device location/locale)

### Priority 3 - Nice to Have

- [ ] Bible viewer (DBP/DBL) with synchronized audio-text
- [ ] Google Cast / Chromecast support
- [ ] Playback speed control
- [ ] Voice search
- [ ] Google Maps country browser
- [ ] Full-screen player mode
- [ ] Track picture slideshow (flipchart)
- [ ] Import audio from device storage
- [ ] Download all audio for a language (zip)
- [ ] Share app (APK/store link)
- [ ] Help tutorial (onboarding slides)
- [ ] FAQ
- [ ] About / diagnostics page
- [ ] Contact regional GRN office
- [ ] Send feedback with screenshot annotation
- [ ] Rate app prompt
- [ ] GRN hotspot support
- [ ] App self-update (non-Play-Store)

---

## Deep Linking Schemes

### Custom Scheme

- `5fish://deeplink/LANGUAGE/{languageId}`
- `5fish://deeplink/LOCATION/{locationId}`
- `5fish://deeplink/PROGRAM/{programId}`
- `5fish://deeplink/VIDEO/{videoId}`
- `5fish://deeplink/SEARCH/{query}`
- `5fish://deeplink/JESUSFILM/{params}`

### HTTP URLs

- `https://fivefish.org/...`
- `https://5fish.mobi/...`
- `https://5fi.sh/...`
- `https://fivefish.mobi/...`
- `https://5fish.org/...`
- Also handles `bible.is` links for DBP content

---

## Settings/Preferences

| Setting                  | Options                                | Default   |
| ------------------------ | -------------------------------------- | --------- |
| UI Language              | System locale + available translations | System    |
| Audio Quality            | Low / High / Auto                      | Auto      |
| Image Quality            | Low / High                             | High      |
| Check for upgrades       | On/Off                                 | On        |
| Download networks        | WiFi only / WiFi+fast mobile / All     | WiFi only |
| Background data networks | Same options                           | WiFi only |
| Show GRN IDs             | On/Off (debug)                         | Off       |
| Analytics                | On/Off                                 | Off       |
| Experimental features    | On/Off                                 | Off       |
| Audio storage location   | Internal / External / Custom           | Internal  |

---

## Current Capacitor App Status

See `ROADMAP.md` for the detailed feature roadmap with Android comparisons.

### Implemented (as of 2026-04-02)

- Browse by region → country → language
- Search (Orama-based, covers languages + locations + programs)
- Audio streaming + local file playback
- Lock screen / notification controls
- Seek ±10s, skip next/previous, auto-advance
- Track download (per track + download all)
- My Library (recent, downloaded programs, pinned languages)
- Download manager page
- Settings page (audio quality, wifi-only)
- About page
- Offline mode banner + graceful degradation
- Program caching for instant load
- Deep link plugin (basic)
- Bottom navigation (Discover, My Library, More)
- Dark/light theme toggle, UI language switching

### Key gaps vs Android (see ROADMAP.md for full details)

- No persistent mini player — controls disappear when navigating away from program page
- No locale-based language chips on home screen
- Track list missing duration/size
- Language info programs not grouped by type (GRN / Jesus Film / Bible)
- More menu is a bottom sheet with 5 items (Android: full page with 8+ items, GRN branding)
- No track scripts viewer
- No search filter chips
- No QR code sharing
- No Help/FAQ/Contact/Feedback pages
- No video playback
