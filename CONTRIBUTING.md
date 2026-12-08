# Contributing to lasso

The rules for every change are in [`CLAUDE.md`](CLAUDE.md). This file is the map and the checks.

## What is in the repo

The repo is `~/.config/herdr-app` itself. Its `.gitignore` lets in only lasso's files.

| Part                 | What it does                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `mods/tasks*`        | The sidebar, the tabs and the pane headers.                                                                                |
| `mods/inbox`         | The sidebar's Work row and the Work inbox behind it.                                                                       |
| `mods/new-work`      | The New work dialog (⌘⇧N).                                                                                                 |
| `mods/context`       | The Context panel.                                                                                                         |
| `mods/tour`          | The tour. Its scripted agent is `bin/lasso-tour-agent`.                                                                    |
| `mods/lasso-data`    | The one place that fetches data (PRs, titles, briefs, transcripts, worktree cleanup) for the other mods. It draws nothing. |
| `mods/claude-footer` | The usage footer.                                                                                                          |
| `claude-mods/jump`   | A Claude Code plugin, loaded in every agent: the Context panel jumps to a prompt in one step.                              |
| `bin/herdr-*`        | Helper scripts, linked into your PATH. Each one explains itself with `--help`.                                             |
| `bin/lasso-*`        | Scripts the mods run (transcripts, git state, titles, usage). Not in your PATH.                                            |
| `lib/`               | Helpers the mods share. `herdr-mods-sync share` copies them into each mod.                                                 |
| `bin/lib.zsh`        | What the zsh scripts share: the PATH, `--help` and helpers such as `repo_dir`.                                             |
| `herdr-agents.md`    | The agent rules: how to start child agents and worktrees.                                                                  |
| `agent-status.md`    | The status block every agent lasso starts ends its turn with. The Work inbox reads it.                                     |
| `lasso-keys.json`    | lasso's shortcuts. `bin/lasso-keys` adds them to your `keys.json`, and a key you use stays yours.                          |
| `layouts/lasso.json` | The layout.                                                                                                                |

## Changing lasso

- **Stock clones.** `tasks`, `tasks-pane` and `tasks-tabs` are clones of Herdr's `sheet-side`,
  `sheet-pane` and `sheet-tabs`. `tasks` draws both sidebar lists: a layout block's `part` prop
  says which (`spaces` or `agents`). Keep the stock files close to stock: put lasso's code in the
  mod's own files (`lasso*.js` and the files they import) and call it from one-line hooks.
  `herdr-mods-sync status` lists lasso's own files: the others are stock.
- **lib/.** Shared helpers, one file per topic. Herdr loads a mod only from its own folder, so
  `herdr-mods-sync share` copies `lib/` into each mod as `mods/<mod>/lib/` (git ignores the
  copies; `install.sh` and `npm test` make them). Edit `lib/`, never a copy.
- **After a Herdr update.** Ask Claude in lasso to update lasso for Herdr: the
  `lasso-herdr-update` skill merges the stock changes and reports what lasso could use. With
  `"maintainer": true` in `lasso.json`, Herdr shows a toast when the clones are behind.
- **Breaking changes.** When a change would break an existing install (a renamed layout, mod,
  key section or `lasso.json` key), add `migrations/<next number>-<what>.zsh` in the same
  commit. `lasso-update` runs each one once per machine after a pull. Exit 0 when done or
  nothing to do, anything else to retry next pull. It must be safe on a fresh install, and it
  never asks a question.

- **Releases.** release-please keeps one open release PR with every `feat:`/`fix:` since the
  last release. Run `/lasso-release` in Claude to turn it into readable notes and merge it: that
  tags the version, updates `CHANGELOG.md` and publishes a GitHub Release.

## Test

Node is needed only for these (`npm install` first).

| Command                                           | What it checks                                                                          |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `herdr-app check ~/.config/herdr-app/mods/<name>` | Herdr loads and renders one mod.                                                        |
| `npm test`                                        | The rules of `lib/` and the mods, without Herdr (every `*.test.mjs`).                   |
| `npm run lint`                                    | oxlint, with its default rules.                                                         |
| `npm run fmt:check`                               | oxfmt formatting. `npm run fmt` fixes it. The stock files are left as Herdr wrote them. |
| `herdr-new-work-test`                             | The New work flow, end to end. Herdr must be running.                                   |

Run `herdr-new-work-test` after a change to the New work flow: `mods/new-work`, `mods/tasks`,
`herdr-open-work` or `herdr-worktree`.
