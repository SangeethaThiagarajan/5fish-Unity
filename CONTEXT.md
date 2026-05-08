# CONTEXT

The authoritative domain spec, glossary, and phased implementation plan for 5fish do **not** live in this repo. They live in the sibling GitLab wiki, which is checked out alongside this repo as `../5fish.wiki/`.

## Where to read

- **[`../5fish.wiki/Spec.md`](../5fish.wiki/Spec.md)** — full product specification with 104 numbered requirements grouped into Core / Standard / Future tiers. Defines users (field evangelists, end listeners), domain concepts (programmes, tracks, languages, dialects, region/country hierarchy), and platform model.
- **[`../5fish.wiki/Features.md`](../5fish.wiki/Features.md)** — phased implementation plan. Spec requirements are referenced as `→ NNN`. GitLab issues are referenced as `#N`.
- **[`../5fish.wiki/Home.md`](../5fish.wiki/Home.md)** — wiki index.

## Linking conventions used in the wiki

- `#N` (e.g. `#2`) — GitLab issue in `glorecnet/grn-application-platform/5fish/5fish`
- `spec NNN` or `→ NNN` — numbered requirement in `Spec.md`

## Architectural decisions

ADRs live in [`docs/adr/`](./docs/adr/) (created lazily as decisions get recorded by `/grill-with-docs` or by hand).

## Vocabulary

When naming domain concepts in issues, refactor proposals, hypotheses, or tests, use the terms as defined in the wiki Spec. If a concept isn't there yet, that's a signal — either reconsider the framing, or note it for the next pass through `/grill-with-docs`.

### Spelling: program, not programme

The codebase, UI, and these agent docs use **American "program"** consistently. The wiki Spec.md still uses British "programme" in places — that's pending an update; do not propagate it into new code or docs. When in doubt, follow the codebase, not the wiki.
