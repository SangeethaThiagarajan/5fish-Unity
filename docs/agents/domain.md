# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Layout: single-context, with the spec hosted in a sibling wiki repo

The domain language for 5fish is not duplicated into this repo. It lives in the sibling GitLab wiki, checked out alongside as `../5fish.wiki/`.

```
/
├── CONTEXT.md                       ← thin pointer file → ../5fish.wiki/
├── docs/
│   ├── adr/                         ← architectural decisions (created lazily)
│   └── agents/                      ← agent-skill configuration (this folder)
└── ../5fish.wiki/                   ← sibling repo, the canonical domain source
    ├── Spec.md                      ← 104 numbered requirements + glossary
    ├── Features.md                  ← phased implementation plan
    └── Home.md
```

This is structurally a **single-context** repo — there is one bounded context for the 5fish product, even though it ships to three platforms (Web, Android, iOS). Build targets are not separate domain contexts; the same vocabulary applies across all of them.

## Before exploring, read these

1. **[`CONTEXT.md`](../../CONTEXT.md)** at the repo root — confirms the wiki layout and points to the canonical files below.
2. **[`../5fish.wiki/Spec.md`](../../../5fish.wiki/Spec.md)** — the glossary and the full requirements list. This is the authoritative source for domain vocabulary.
3. **[`../5fish.wiki/Features.md`](../../../5fish.wiki/Features.md)** — phased plan. Useful when figuring out where a piece of work sits relative to the rest.
4. **[`docs/adr/`](../adr/)** — read ADRs that touch the area you're about to work in.

If `docs/adr/` is empty or missing, **proceed silently**. Don't flag its absence; don't suggest creating ADRs upfront. The producer skill (`/grill-with-docs`) creates them lazily when decisions actually get resolved.

## Use the wiki's vocabulary

When your output names a domain concept (issue title, refactor proposal, hypothesis, test name), use the term as defined in `../5fish.wiki/Spec.md`. Examples of vocabulary the wiki uses deliberately:

- **Program** (American spelling — used consistently in code, UI, and docs; note that the wiki Spec.md still uses British "programme" pending an update), **track**, **illustration**, **slide**
- **Language**, **dialect**, **region**, **country**
- **Field evangelist** (primary user), **end listener** (secondary user)
- **Core / Standard / Future** (priority tiers, not generic terms)
- **GAP** (the GRN Application Platform Nuxt layer)

Don't drift to synonyms the glossary avoids. If the concept you need isn't in the wiki yet, that's a signal — either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for `/grill-with-docs`).

### Platform terms map to domain terms at the seam

When a platform API (MediaSession, lock-screen notifications, native audio plugins, etc.) uses generic music-industry vocabulary, internal code uses the 5fish domain term and the adapter translates at the boundary. Established mappings:

| Platform term (e.g. MediaSession) | 5fish domain term |
| --- | --- |
| `artist` | `language` |
| `album` | `program` |
| `artwork` | `picture` |

The pattern: types, function parameters, state shapes, and tests all use the domain term. Only the adapter that talks to the platform knows about the platform term, and the mapping happens in one place — the adapter. New seams (sharing, search, push-notification metadata, etc.) should follow the same discipline.

## Reference syntax used in the wiki

- **`#N`** (e.g. `#2`) — GitLab issue
- **`spec NNN`** or **`→ NNN`** — numbered requirement in `Spec.md`

When you generate output that will be read alongside the wiki (issue descriptions, PRDs, ADRs), use the same conventions so cross-references work.

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-0007 (event-sourced orders) — but worth reopening because…_

## Spec conflicts

The wiki Spec is the source of truth for what the product *is*. If a proposal contradicts a numbered requirement, name the requirement and the contradiction explicitly rather than quietly working around it:

> _Contradicts spec 040 (offline-first language list) — proposing to revisit because…_
