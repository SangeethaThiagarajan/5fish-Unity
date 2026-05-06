# 5fish Unity

Capacitor-packaged Nuxt app for 5fish, built on the GAP framework.

## Structure

- `app/`, `pages/`, `components/`, `composables/` — Nuxt 4 application code
- `gap/` — the GAP framework, pulled in as a git submodule. `nuxt.config.ts` extends from here.
- `android/`, `ios/` — native Capacitor projects
- `maestro/` — real-device end-to-end test flows (Capacitor build)
- `tests/` — Playwright tests against the PWA build
- `openspec/` — behavioural specifications for the POC
- `docs/` — roadmap and Android feature catalog
- `scripts/` — build-time helpers (index/thumbnail bundling, native-audio/downloader patches)

## Setup

Authenticate with GitLab when prompted using `oauth2` as the username and a [Personal Access Token](https://gitlab.globalrecordings.net/-/user_settings/personal_access_tokens?page=1&state=active&sort=expires_asc) with `read_repository` scope as the password.

```bash
git clone --recurse-submodules <this repo>
# or, if you already cloned:
git submodule update --init --recursive --depth 1

npm install
```

The `preinstall` script runs `npm install` inside the `gap/` submodule first, then the root install runs.

## Scripts

| Script                      | Purpose                                                               |
| --------------------------- | --------------------------------------------------------------------- |
| `npm run dev`               | Dev server (web/PWA target)                                           |
| `npm run build`             | Production web build                                                  |
| `npm run build:mobile`      | Static site for Capacitor (`NUXT_MOBILE=true`)                        |
| `npm run mobile`            | `build:mobile` + `cap sync` — ready to open in Android Studio / Xcode |
| `npm run bundle-indexes`    | Download Orama search indexes from GCS for offline use                |
| `npm run bundle-thumbnails` | Download thumbnail images referenced by the bundled indexes           |
| `npm run search:build`      | Rebuild the cloud-side search indexes                                 |
| `npm run cap:android`       | Open the Android project in Android Studio                            |
| `npm run cap:ios`           | Open the iOS project in Xcode                                         |
| `npm run test:android`      | Run all Maestro flows against the connected Android device/emulator   |
| `npm run test:ios`          | Run all Maestro flows against the connected iOS simulator             |
| `npm run test:e2e`          | Playwright PWA tests                                                  |

## OpenSpec

Behavioural specifications live under `openspec/`. The `@fission-ai/openspec` CLI is installed as a dev dependency; invoke it via `npx`:

```bash
npx openspec list                              # list active changes
npx openspec validate <change-id>              # validate a change
npx openspec show <change-id>                  # display a change
```

### Using OpenSpec with Claude Code

Claude Code picks OpenSpec up automatically when the CLI is available. Four slash commands are available for the typical workflow:

| Command                       | Purpose                                                                           |
| ----------------------------- | --------------------------------------------------------------------------------- |
| `/opsx:explore <topic>`       | Thinking-partner mode. Claude reads code and discusses ideas but won't implement. |
| `/opsx:propose <description>` | Drafts a full change — proposal, design, spec deltas, tasks — in one go.          |
| `/opsx:apply`                 | Works through `tasks.md` of an in-flight change, editing real code.               |
| `/opsx:archive <change-id>`   | Promotes a completed change's specs to `openspec/specs/` as the new baseline.     |

Claude treats spec files as authoritative context:

- `openspec/specs/<capability>/spec.md` is the contract it checks behaviour against.
- `openspec/changes/<change-id>/` is the working draft for an in-flight change.

### This repo's in-flight change

`document-5fish-capacitor-poc` is a **retroactive** documentation of the POC. Archiving it would make its six capability specs (`5fish-capacitor-shell`, `5fish-offline-search`, etc.) the baseline that every future change modifies. Hold off archiving until a human has reviewed the specs against real behaviour — don't let an AI archive it unilaterally.

## Notes

- The `gap/` submodule currently points at the `feature-capacitor-test` branch of `grn-application-platform/framework`. Move to `dev` once the Capacitor-support changes there are merged.
- Requires GRN GitLab NPM token for `@glorecnet/*` packages; see the framework README for configuration.

In PowerShell run the following command to set the token as an environment variable for all future sessions:

```PowerShell
[Environment]::SetEnvironmentVariable("NPM_TOKEN", "<paste-token>", "User")
```
