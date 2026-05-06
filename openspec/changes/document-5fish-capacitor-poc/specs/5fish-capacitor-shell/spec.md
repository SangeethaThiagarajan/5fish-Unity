## ADDED Requirements

### Requirement: One codebase produces three targets

The 5fish application SHALL build from a single source tree (`.5fish/`) into three distribution targets: an Android native app, an iOS native app, and a browser-installable PWA. The Vue/Nuxt application code, search datasource configuration, translations, and bundled assets MUST be shared across all three targets; platform-specific code MUST be limited to platform integrations (native plugins, platform manifests, build configuration).

#### Scenario: Feature implemented once, reaches all platforms

- **WHEN** a new page or composable is added under `.5fish/app/`
- **THEN** it is available in the Android build, the iOS build, and the PWA build without duplication

#### Scenario: Platform-specific code is isolated

- **WHEN** a feature requires native behavior (e.g. filesystem access, background audio)
- **THEN** the platform-specific integration is loaded dynamically (via `import('@capacitor/...')` or equivalent) so the same source compiles for the web target

### Requirement: Mobile build produces a fully static output

The mobile build SHALL produce a static site (no Node.js server, no SSR) suitable for packaging inside a native app bundle. Runtime code MUST NOT depend on a companion server being deployed alongside the app.

#### Scenario: Mobile build output contains no server entry

- **WHEN** the mobile build step completes
- **THEN** the build output is a directory of static assets (HTML, JS, CSS, bundled indexes, bundled thumbnails) with no server bundle

#### Scenario: Installed app runs with no companion server

- **WHEN** the app is installed and launched on a device
- **THEN** the app renders its first screen and becomes interactive without contacting any first-party `/api` endpoint

### Requirement: PWA build is deployable to a static web host

The web (PWA) build SHALL produce a static site deployable to any static host serving `fivefish.org`. The PWA MUST install to the user's device via a standards-compliant web app manifest and MUST register a service worker that caches shell assets for offline use.

#### Scenario: PWA install prompt

- **WHEN** a supported browser loads `fivefish.org` for the first time and the install criteria are met
- **THEN** the browser surfaces an install prompt that adds the app to the device

#### Scenario: PWA cold load while offline after first visit

- **WHEN** the user has visited the PWA once online, then goes offline, then re-opens the installed PWA
- **THEN** the app shell, bundled indexes, and bundled thumbnails load from the service-worker cache and the app is interactive

### Requirement: Native app proxies runtime API calls to the production host

When the app is running as a native build (no local server), any runtime code that calls a first-party `/api/*` path SHALL transparently be redirected to `https://fivefish.org/api/*` so that code paths written for the server-backed GAP context continue to work. The web (PWA) build MUST NOT apply this proxy, because it is served from `fivefish.org` directly.

#### Scenario: Native build rewrites /api calls

- **WHEN** a module in the native app calls `fetch('/api/foo')`
- **THEN** the call is issued against `https://fivefish.org/api/foo`

#### Scenario: PWA build does not rewrite /api calls

- **WHEN** the PWA calls `fetch('/api/foo')` from `https://fivefish.org`
- **THEN** the call goes to `https://fivefish.org/api/foo` without a proxy layer interposing

### Requirement: Logging fire-and-forget path never fails the app

Runtime code in the native build SHALL tolerate the absence of a logging backend. Log-shipping calls that have no server to reach MUST resolve successfully rather than throwing, rejecting, or producing visible network errors.

#### Scenario: Log shipping on native build

- **WHEN** native runtime code invokes the remote log-shipping endpoint
- **THEN** the call resolves successfully and no error is surfaced to the user or the console network tab

### Requirement: Deep links open the correct in-app destination

The app SHALL register and handle a custom URL scheme (`fivefish://`) and a universal HTTPS scheme (`https://fivefish.org/...`) so that taps from other apps, notifications, or web pages open the corresponding in-app page. The supported URL shapes are:

- `fivefish://deeplink/LANGUAGE/{id}` → language page
- `fivefish://deeplink/LOCATION/{id}` → location page
- `fivefish://deeplink/PROGRAM/{id}` → program page
- `fivefish://deeplink/SEARCH/{query}` → search
- `https://fivefish.org/language/{id}` → language page
- `https://fivefish.org/program/{id}` → program page
- `https://fivefish.org/location/{id}` → location page

#### Scenario: Launching app from a language deep link

- **WHEN** the user taps `fivefish://deeplink/LANGUAGE/83426` from another app
- **THEN** the 5fish app launches and navigates directly to the language 83426 page

#### Scenario: Deep link arrives while app is running

- **WHEN** the app is already in the foreground and a `fivefish://` URL is opened
- **THEN** the current route is replaced with the deep link's target page

#### Scenario: HTTPS link opens in-app on native

- **WHEN** the user taps `https://fivefish.org/program/12345` on a device with the native app installed
- **THEN** the native app opens and navigates to the program page, rather than opening the browser

### Requirement: App restores its last route after a cold launch

When a native app cold-launches (process was killed by the OS or the user), the app SHALL restore the route the user was last on, unless the launch was triggered by a deep link (in which case the deep link takes precedence).

#### Scenario: User returns after OS kills WebView

- **WHEN** the user navigates to `/program/123`, sends the app to the background, the OS kills the process, and the user re-opens the app from its home-screen icon
- **THEN** the app opens on the program page, not on the home page
- **Covered by:** `.5fish/maestro/route-restore.yaml`

#### Scenario: Deep link overrides saved route

- **WHEN** the last saved route is `/program/123` and the app is launched via a `fivefish://deeplink/LANGUAGE/99` URL
- **THEN** the app opens on the language page (deep link wins)

### Requirement: App reconciles background state when returning to the foreground

When the app returns to the foreground from the background, it SHALL reconcile any state that may have changed while the WebView was suspended (in particular: the status of downloads that completed while the JS context was not running).

#### Scenario: Download completes while app is backgrounded

- **WHEN** the user starts a download, backgrounds the app, and the download completes while the WebView is suspended
- **THEN** on returning to the foreground, the download's UI state reflects "complete" within a short interval, without requiring the user to manually refresh
- **Covered by:** `.5fish/maestro/download-all-language-background.yaml`, `.5fish/maestro/download-background.yaml`

### Requirement: Native builds request only the permissions the app actually uses

Each native build SHALL declare only the permissions that its shipped features require. Permissions for deferred/unimplemented features (e.g. location, microphone, camera, background geolocation) MUST NOT be declared until those features ship.

#### Scenario: Current POC permission set

- **WHEN** a user installs the 5fish Capacitor POC
- **THEN** the permission prompts they see are limited to Internet access and (where applicable) notification permission for background download/playback

### Requirement: Build output includes offline-usable content from first launch

The mobile build output SHALL include, at a minimum, the bundled search indexes and bundled thumbnails required for the home screen, search, and region-browse flows to render without a network connection. A user who installs the app and launches it in airplane mode MUST be able to browse languages, browse locations, and perform searches against the bundled content.

#### Scenario: First-launch airplane-mode browse

- **WHEN** the user installs the app, enables airplane mode, and launches it for the first time
- **THEN** the home screen renders with thumbnails, region browsing works, and searching returns results from the bundled indexes
- **Partially covered by:** `.5fish/maestro/home.yaml` (home renders, regions visible) and `.5fish/maestro/search.yaml` (regions tap through to location page). Neither test runs in airplane mode — offline-first verification is currently manual.
