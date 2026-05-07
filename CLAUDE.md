# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

5fish is a cross-platform app (Web, Android, iOS) for finding and sharing gospel audio in 7,000+ language dialects, built and operated by Global Recordings Network. The iOS build is a Capacitor-based rebuild replacing the previous .NET MAUI app; the web build is a Nuxt 4 app on top of the GAP framework layer vendored under `gap/`. Field evangelists in low/no-connectivity environments are the primary users.

The full product spec and phased implementation plan live in the sibling [`5fish.wiki`](../5fish.wiki/) repo (the GitLab project wiki). See [`CONTEXT.md`](./CONTEXT.md) for pointers.

The vendored GAP layer has its own [`gap/CLAUDE.md`](./gap/CLAUDE.md) with framework-level guidance — read it when working inside `gap/`.

## Agent skills

### Issue tracker

GitLab Issues at `glorecnet/grn-application-platform/5fish/5fish` on self-hosted `gitlab.globalrecordings.net`, via the `glab` CLI. See [`docs/agents/issue-tracker.md`](./docs/agents/issue-tracker.md).

### Triage labels

Existing GitLab labels reused where they already cover a triage role: `Planned` (waiting on reporter) and `Ready to Start` (ready for human). Other roles use canonical names. See [`docs/agents/triage-labels.md`](./docs/agents/triage-labels.md).

### Domain docs

Single-context. The authoritative domain spec and feature plan live in the sibling `5fish.wiki` repo, not duplicated into this repo. See [`docs/agents/domain.md`](./docs/agents/domain.md).
