# Issue tracker: GitLab (self-hosted)

Issues and PRDs for this repo live as GitLab issues at `glorecnet/grn-application-platform/5fish/5fish` on the **self-hosted** instance `gitlab.globalrecordings.net`. Use the [`glab`](https://gitlab.com/gitlab-org/cli) CLI for all operations.

## Self-hosted host setup

`glab` defaults to `gitlab.com`. For this repo it must be authenticated against the self-hosted host:

```sh
glab auth login --hostname gitlab.globalrecordings.net
```

Inside a clone of this repo, `glab` infers the project from `git remote -v`, so most commands then "just work" without `--repo`. If a command targets the wrong host, pass `--hostname gitlab.globalrecordings.net` or `GITLAB_HOST=gitlab.globalrecordings.net` explicitly.

## Conventions

- **Create an issue**: `glab issue create --title "..." --description "..."`. Use a heredoc for multi-line descriptions. Pass `--description -` to open an editor.
- **Read an issue**: `glab issue view <number> --comments`. Use `-F json` for machine-readable output.
- **List issues**: `glab issue list -F json` (lists opened issues by default). Add `--closed` for closed, `--all` for both. Filter with `--label "..."` (repeat for multiple).
- **Comment on an issue**: `glab issue note <number> --message "..."`. GitLab calls comments "notes".
- **Apply / remove labels**: `glab issue update <number> --label "..."` / `--unlabel "..."`. Multiple labels can be comma-separated or by repeating the flag. For label strings with spaces (e.g. `Ready to Start`, `Planned`), quote them.
- **Close**: `glab issue close <number>`. `glab issue close` does not accept a closing comment, so post the explanation first with `glab issue note <number> --message "..."`, then close.
- **Merge requests**: GitLab calls PRs "merge requests". Use `glab mr create`, `glab mr view`, `glab mr note`, etc. — the same shape as `gh pr ...` with `mr` in place of `pr` and `note`/`--message` in place of `comment`/`--body`.

## Wiki linking convention

The sibling wiki references issues as `#N` (e.g. `#2`, `#6`). When creating new issues that the wiki will reference, this is the implicit link target — no need to fully-qualify the project path in wiki references.

## When a skill says "publish to the issue tracker"

Create a GitLab issue via `glab issue create`.

## When a skill says "fetch the relevant ticket"

Run `glab issue view <number> --comments`.
