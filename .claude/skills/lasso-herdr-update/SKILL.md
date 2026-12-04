---
name: lasso-herdr-update
description: Bring lasso up to date with a new Herdr release. Merges Herdr's stock mod changes into lasso's clones, reads what changed in Herdr's notes and mod API docs, says what lasso could adopt, then commits and pushes. Use when the user says "herdr updated", "update lasso for Herdr", "lasso mods are behind Herdr", or "/lasso-herdr-update".
---

# Update lasso for a new Herdr

lasso clones four stock Herdr mods (`tasks`, `tasks-pane`, `tasks-spaces`, `tasks-tabs`). Each
`mod.json` has `cloned_from.version`: the Herdr they follow. After a Herdr update they fall
behind until merged.

Work in the live install, `~/.config/herdr-app` on `main`: `herdr-mods-sync` always writes
there, whatever folder Claude runs in. Its `mods/` must be clean, or the merge refuses.

## Steps

1. `herdr-mods-sync status`. Nothing behind: say so and stop. Note the old version (the
   clones' `cloned_from.version`) and the new one (`herdr-app --version`).
2. `herdr-mods-sync merge`. It fetches Herdr's source into `~/.cache/lasso/herdr-app` and
   runs `herdr-app check` on each clone.
   - Conflict markers: resolve as Herdr's new code plus lasso's one-line hooks (CLAUDE.md,
     "Stock clones"). Keep lasso's edits in its own files, not in `main.js`.
   - A check fails: fix it before going on.
3. Read what changed between the two versions:
   - Notes: `~/.config/herdr-app/update-notes-cache.md`, every section above the old version.
   - API docs: `git -C ~/.cache/lasso/herdr-app diff v<old> v<new> -- defaults/AGENTS.md docs/`.
     Look for what touches lasso: the mod API, `hc`, `herdr-app do`, layouts, `keys.json` or
     `settings.json` defaults, and anything lasso does by hand that Herdr now does itself.
4. Run the checks in CONTRIBUTING.md, "Test".
5. Commit only the clone files, by name (a glob like `mods/*/mod.json` also catches Herdr's own
   ignored mods). Message: `fix: the Herdr clones follow Herdr <new>, <what changed in a few
   words>`. Push to `main`.
6. Reply with a table: each change in Herdr's notes, and whether it affects lasso. Then the
   adoptions worth doing as a `**Decide:**`, each in one line. Adopt nothing without a yes.

## When lasso adopts a new Herdr API

Raise the minimum Herdr version in the same commit, in all three places:
`README.md` ("Herdr 0.1.x or later"), `install.sh` (`is-at-least`) and `SETUP.md`.
