---
name: lasso-herdr-update
description: Bring lasso up to date with a new Herdr or herdr-core release. Merges Herdr's stock mod changes into lasso's clones, then reads both changelogs and source diffs and reports what lasso could use to get simpler or better, without changing it. Use when the user says "herdr updated", "herdr-core updated", "update lasso for Herdr", "lasso mods are behind Herdr", or "/lasso-herdr-update".
---

# Update lasso for a new Herdr

Herdr has two parts, each with its own releases:

- **Herdr** (the app, `herdr-app --version`): its stock mods, the mod API, layouts. lasso clones
  four stock mods (`tasks`, `tasks-pane`, `tasks-spaces`, `tasks-tabs`). Each `mod.json` has
  `cloned_from.version`: the Herdr they follow.
- **herdr-core** (`hc --version`): terminals, agents, `hc`. The app updates it on its own. lasso
  has no file that pins it, so the last check is the date of the last update commit:
  `git -C ~/.config/herdr-app log -1 --format=%ad --date=short -- mods/tasks/mod.json`.

Work in the live install, `~/.config/herdr-app` on `main`: `herdr-mods-sync` always writes
there, whatever folder Claude runs in. Its `mods/` must be clean, or the merge refuses.

## Steps

1. Find what is new:
   - Herdr: `herdr-mods-sync status`. Old version: the clones' `cloned_from.version`.
   - herdr-core: releases dated after the last check, in
     `gh api repos/herdrdev/herdr-core/contents/CHANGELOG.md -H "Accept: application/vnd.github.raw"`.
   - Neither has anything new: say so and stop.
2. Herdr behind: `herdr-mods-sync merge`. It fetches Herdr's source into
   `~/.cache/lasso/herdr-app` and runs `herdr-app check` on each clone.
   - Conflict markers: resolve as Herdr's new code plus lasso's one-line hooks (CLAUDE.md,
     "Stock clones"). Keep lasso's edits in its own files, not in `main.js`.
   - A check fails: fix it before going on.
3. Read every change between the old and new versions, from the source of both parts. Herdr
   is in `~/.cache/lasso/herdr-app` (the merge fetched it). Clone or fetch
   `https://github.com/herdrdev/herdr-core` into `~/.cache/lasso/herdr-core`. In each repo:
   - Notes: Herdr's are in `~/.config/herdr-app/update-notes-cache.md` (every section above the
     old version), herdr-core's in its `CHANGELOG.md`.
   - Every commit: `git log --format='%h %s' v<old>..v<new>`. It shows what the notes leave out.
   - The API, exactly: Herdr `api/herdr.d.ts api/gpui-kit.d.ts` (the mod API), herdr-core
     `schema/hc.openrpc.json` (what `hc` and apps can call). Plus the docs: Herdr
     `defaults/AGENTS.md docs/`, herdr-core `AGENTS.md docs/ skills/`.
   - The code: `git diff --stat v<old>..v<new>`, then the diffs of the commits that touch what
     lasso uses. Skip tests, lockfiles, `vendor/` and other platforms' code.
   - A diff over about 5,000 lines: give each part to a subagent with step 4's search list,
     and use its findings.
4. Look for what lasso could use. For each new feature or fix, search lasso (`bin/`, `lib/`,
   `mods/`, `herdr-agents.md`) for code it would replace or improve:
   - polling, timers or retries that a new event, subscription or wait could replace;
   - a workaround for a bug Herdr or herdr-core now fixed;
   - something lasso builds by hand that Herdr now offers (an API, a setting, an `hc` flag);
   - a new feature that would make a lasso feature nicer for the person using it.
   - **Report only. Change nothing for these**, not even a small one.
5. Herdr merged: run the checks in CONTRIBUTING.md, "Test". Commit only the clone files, by
   name (a glob like `mods/*/mod.json` also catches Herdr's own ignored mods). Message:
   `fix: the Herdr clones follow Herdr <new>, <what changed in a few words>`. Push to `main`.
   Only herdr-core changed: nothing to commit.
6. Reply with:
   - a table per part (Herdr, herdr-core): each change in its notes, and whether it affects lasso;
   - the findings from step 4, ranked by value: what to change (`file:line`), what it removes
     or improves, and its rough size. None: say so.
   - a `**Decide:**` with the findings worth doing. Do them only on a yes.

## When lasso adopts a new Herdr API

Raise the minimum version in the same commit. Herdr: `README.md` ("Herdr 0.1.x or later"),
`install.sh` (`is-at-least`) and `SETUP.md`. herdr-core: add its minimum next to Herdr's there.
