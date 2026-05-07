# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's GitLab issue tracker.

| Canonical role     | Label in our tracker | Meaning                                  |
| ------------------ | -------------------- | ---------------------------------------- |
| `needs-triage`     | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`       | `Planned`            | Waiting on reporter for more information |
| `ready-for-agent`  | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`  | `Ready to Start`     | Requires human implementation            |
| `wontfix`          | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from the right-hand column.

`Planned` and `Ready to Start` are pre-existing labels in the GitLab project that overlap with the canonical `needs-info` and `ready-for-human` roles, so the skills reuse them rather than create duplicates. The other three label strings will be created on first use if they don't already exist.

When applying labels via `glab`, quote strings containing spaces:

```sh
glab issue update 42 --label "Ready to Start"
glab issue update 42 --label "Planned" --unlabel "needs-triage"
```
