---
name: lasso-release
description: Cut a lasso release. Rewrites release-please's open release PR into short readable notes (a few headed sections, most important first, then a short list of smaller things, with an emoji per area, and every commit folded away), shows the user that draft, and on a yes merges it so the tag, CHANGELOG.md and GitHub Release go out. Use when the user says "release lasso", "cut a release", "/lasso-release", asks for lasso's release notes, or asks to rewrite the release PR's notes without releasing.
---

# Cut a lasso release

release-please (`.github/workflows/release-please.yml`) keeps one open PR, titled like
`chore(main): release 0.2.0`, with a raw list of every `feat:`/`fix:` since the last release.
Its notes become the GitHub Release and the `CHANGELOG.md` entry when it merges. This skill
rewrites them into something a person reads, then merges.

## Steps

1. Find the release PR: `gh pr list -R robertbenjamin/lasso --label "autorelease: pending" --json number,title,headRefName,url`.
   None open: say there is nothing to release yet and stop.
2. Read what changed: `git fetch origin --tags`, then
   `git log <last tag>..origin/main --no-merges --format='%h %s'` (last tag:
   `git describe --tags --abbrev=0 origin/main`).
3. Write the notes in the format below, then the whole PR body in a temp file:
   - release-please's first line (`:robot: I have created a release *beep* *boop*`) and its `---`;
   - its `## [x.y.z](compare link) (date)` heading, as the PR has it now;
   - the notes;
   - every commit, folded:
     `git log <last tag>..origin/main --no-merges --format='- [%h](https://github.com/robertbenjamin/lasso/commit/%H) %s'`;
   - its closing `---` and footer line, as the PR has it now.
4. Put the body on the PR at once, so the user can read it there too. Use the API: a release body is
   long, and checks on PR descriptions may refuse `gh pr edit` for it:
   `jq -Rs '{body: .}' <body> | gh api -X PATCH repos/robertbenjamin/lasso/pulls/<n> --input -`.
5. Show the draft in chat: the notes as they read, the number of commits folded below them,
   and the PR's link. Ask for a yes, or changes (then back to 3).
   **Asked only for the notes, not a release:** stop here. Say that the next push to main resets
   the PR's notes (release-please rewrites it on every push), so they are written again at release.
6. On a yes, release at once, before another push can reset the notes:
   - `CHANGELOG.md` on the PR branch: replace the new version's section with the notes (keep
     its heading). Commit with `fix: release notes for x.y.z` and push to the PR branch.
   - Read the PR body again. Without the notes (a push came in): new commits since step 2 go
     back to step 3 and a new yes; none, put the body back as in step 4.
   - `gh pr merge <n> --squash`.
7. Check the Release: `gh release view v<x.y.z> -R robertbenjamin/lasso`. If its body is still the
   raw list, `gh release edit v<x.y.z> --notes-file <notes>`. Link the user to the Release.

## Notes format

Short and read top to bottom: a few headed sections, then one list, then the commits folded.
No Features / Fixes split: a change shows once, where its importance puts it.

```markdown
### <emoji> <Short headline in plain words>

One or two plain sentences: what changed for the person, and how to use or turn it off.

### <emoji> <Next headline>

...

### Smaller things

- <emoji> <one line each, no period>

<details><summary>📜 All commits</summary>

- [<sha>](<commit url>) <subject>

</details>
```

Example (0.2.0):

```markdown
### 🗂️ Work is now an Inbox

The Work page (⌘K) shows the one agent that needs you most, with a short summary of what it asks. Answer, reply or peek right from the card.

### Smaller things

- 🆕 New work sends your text as typed, and works with Spaces hidden
```

- **Headed sections:** 2 to 4, picked by impact on the person, not by commit count. Each is a
  `###` heading (a bold line runs into the next one in CHANGELOG.md) and at most two sentences.
- **Smaller things:** at most about 5 lines. Leave out fixes a person would never notice; the
  folded commit list has them.
- **Order:** most important first. Importance is how much it changes a person's day (a new flow
  or a changed default beats a polish), then how many people hit it, then the size of the
  change (`git show --shortstat`). Never sort by area or date.
- **Emojis:** one per heading or line, the area's emoji below, so the same area always looks
  the same. A headline may use a more fitting one.

| Area          | Emoji | Area         | Emoji |
| ------------- | ----- | ------------ | ----- |
| Install       | 📦    | Work board   | 🗂️    |
| Updates       | 🔄    | Tour         | 🎓    |
| Context panel | 🧠    | Agents       | 🤖    |
| New work      | 🆕    | Usage footer | 📊    |
| Sidebar       | 🧭    | Releases     | 🏷️    |

- Merge commits that tweak the same thing into one line (ten commits on a pill's color: one line).
- Drop commits that only undo or redo something inside this release, and commits that change
  only README.md, CONTRIBUTING.md or CLAUDE.md (docs for contributors, not for users).
- Short, plain English, no em-dashes, no internal names a user never sees (`lasso-data`, `herdr-conf`), no ticket IDs.
- Never name people, companies or private repos: the repo is public.
