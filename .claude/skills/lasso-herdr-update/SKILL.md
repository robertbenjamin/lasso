---
name: lasso-herdr-update
description: Bring lasso up to date with a new Herdr or herdr-core release. Merges Herdr's stock mod changes into lasso's clones, then reads both changelogs and source diffs and reports what lasso could use to get simpler or better, without changing it. Use when the user says "herdr updated", "herdr-core updated", "update lasso for Herdr", "lasso mods are behind Herdr", or "/lasso-herdr-update".
---

# Update lasso for a new Herdr

Herdr has two parts, each with its own releases and public repo:

- **Herdr** (`herdr-app --version`, source in `~/.cache/lasso/herdr-app`): stock mods, the mod
  API, layouts. lasso clones three stock mods. Each clone's `mod.json` has
  `cloned_from.version`: the Herdr it follows.
- **herdr-core** (`hc --version`, source: clone or fetch `https://github.com/herdrdev/herdr-core`
  into `~/.cache/lasso/herdr-core`): terminals, agents, `hc`. The app updates it on its own and
  lasso pins no version, so the old version is the last release before the date of
  `git -C ~/.config/herdr-app log -1 --format=%ad -- mods/tasks/mod.json`.

Work in `~/.config/herdr-app` on `main`: `herdr-mods-sync` always writes there, whatever folder
Claude runs in. Its `mods/` must be clean, or the merge refuses.

## Steps

1. Find what is new: `herdr-mods-sync status` for Herdr, the tags of the herdr-core repo for
   herdr-core. Neither has anything new: say so and stop.
2. Herdr behind: `herdr-mods-sync merge`. It fetches Herdr's source and runs `herdr-app check`
   on each clone. Resolve conflict markers as Herdr's new code plus lasso's one-line hooks
   (CLAUDE.md, "Stock clones"). Fix a failing check before going on.
3. In each repo, read what changed between `v<old>` and `v<new>`:
   - the notes: Herdr's `~/.config/herdr-app/update-notes-cache.md`, herdr-core's `CHANGELOG.md`;
   - the API, exactly: Herdr `api/herdr.d.ts api/gpui-kit.d.ts`, herdr-core
     `schema/hc.openrpc.json`, and both repos' `AGENTS.md` and `docs/`;
   - the code: `git log --format='%h %s'`, then the diffs of the commits that touch what lasso
     uses. Skip tests, lockfiles, `vendor/` and other platforms. A huge diff goes to a subagent.
4. Search lasso (`bin/`, `lib/`, `mods/`, `herdr-agents.md`) for what the changes could improve:
   polling an event or wait could replace, a workaround for a now-fixed bug, something lasso
   builds by hand that Herdr now offers, or a lasso feature a new one would make nicer.
   **Report only: change nothing for these.**
5. Herdr merged: run the checks in CONTRIBUTING.md, "Test". Commit only the clone files, by name
   (a glob like `mods/*/mod.json` also catches Herdr's own ignored mods), as
   `fix: the Herdr clones follow Herdr <new>, <what changed in a few words>`. Push to `main`.
6. Reply with a table per part (each change, and whether it affects lasso), then step 4's
   findings ranked by value (`file:line`, what it removes or improves, rough size), then a
   `**Decide:**` with the ones worth doing. Do them only on a yes.

A finding that uses a new Herdr API raises the minimum Herdr in `README.md`, `install.sh`
(`is-at-least`) and `SETUP.md`, in the same commit.
