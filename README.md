<div align="center">

```
╦  ┌─┐┌─┐┌─┐┌─┐
║  ├─┤└─┐└─┐│ │
╩═╝┴ ┴└─┘└─┘└─┘
```

**Run a whole team of Claude Code agents from one Herdr window.**

Paste a ticket, get an agent in its own worktree. Agents start helpers, read their screens and
talk back. A sidebar and an inbox show who is working, who needs you and which PR is waiting.

</div>

---

## ⚡ Install

**You need these first:**

| What                      | Get it                                                               |
| ------------------------- | -------------------------------------------------------------------- |
| 🍎 macOS with Homebrew    | [brew.sh](https://brew.sh)                                           |
| 🐑 Herdr 0.1.18 or later  | Install it, then **start it once** (it makes `~/.config/herdr-app`)  |
| 🤖 Claude Code, logged in | `curl -fsSL https://claude.ai/install.sh \| bash`, then run `claude` |
| 🐙 GitHub CLI, logged in  | `brew install gh && gh auth login`                                   |

**Then run one command:**

```sh
gh repo clone robertbenjamin/lasso /tmp/lasso && /tmp/lasso/install.sh
```

The installer checks everything, offers to install what is missing (`jq`, `gh`), asks for the
folder that holds your repos and wires it all up. Then **restart Herdr**: a two-minute tour opens
by itself. See [Take the tour](#-take-the-tour).

<details>
<summary>What the installer does, step by step</summary>

1. Checks the tools and the Herdr version. Offers `brew install` for missing ones and
   `gh auth login` when you are logged out.
2. Copies lasso into `~/.config/herdr-app`. Your own `keys.json` and `settings.json` stay as
   `<name>.bak`. It moves the git folder there too, so `git -C ~/.config/herdr-app pull` updates lasso.
3. Writes `lasso.json` with your repos folder (it suggests `~/code`, `~/src`, ... when they exist).
   An existing `lasso.json` is never touched.
4. Links the `herdr-*` scripts into `~/.local/bin` and the agent rules into `~/.claude/rules/`.
5. Installs the `lasso-jump` Claude Code plugin.
6. Offers to trust `~/.herdr/worktrees` in Claude Code once, so new worktrees start without a prompt.

It is safe to run again: `~/.config/herdr-app/install.sh`. Flags: `--work-root DIR` and
`--yes` (ask nothing).

</details>

**Update:** automatic. Herdr pulls lasso when it starts and every hour (`bin/lasso-pull`), and
picks up the changes live. Then `lasso-update` runs, which fixes anything a change
broke on your machine (for example a renamed layout). A pull that would touch your own commits
or edits waits until it can go through cleanly. `"autoUpdate": false` in `lasso.json` turns it
off; then update with `git -C ~/.config/herdr-app pull`. Set lasso up without `install.sh`?
Run `~/.config/herdr-app/bin/lasso-update` once: it turns the hook on, and later pulls need
nothing.

---

## ✨ What you get

|     | Feature            | What it does                                                                                                    |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------------- |
| 🆕  | **New work** ⌘⇧N   | Paste a Linear ticket, a PR link or a note. Claude starts in a fresh worktree of the right repo.                |
| 🧭  | **Sidebar**        | Agents grouped by kind (Recurring, Ship, Review, Side), with live status and their child agents nested.         |
| 📥  | **Work inbox** ⌘K  | Every thread of agents, the ones that need you first: what each asks, with the replies that fit as buttons.     |
| 🔗  | **Context panel**  | The task's link (a Slack thread gets a short summary), its ticket, PRs and branch. One click jumps to a prompt. |
| 📊  | **Usage footer**   | Your Claude usage for the 5 hour and the weekly window.                                                         |
| 🤝  | **Agent teamwork** | Agents start child agents in split panes and talk to them. See below.                                           |

### 📥 The Work inbox

⌘K, or the Work row in the sidebar. One row per thread: a top-level agent and every agent under
it.

The page has two views, switched in its bar. **Overview** lists every thread in one row, by
section. **One at a time** shows a single thread that needs you: why, the
facts to decide by and the answers as buttons, then the next one. A click on a thread that needs you opens it there.

| Section               | What is in it                                                                                                                                                                 |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Needs you**         | An agent is blocked or asked you something, CI failed, a reviewer asked for changes, a PR has a merge conflict or review comments nobody answered, or a PR is ready to merge. |
| **Working**           | An agent in the thread is busy.                                                                                                                                               |
| **Waiting on others** | A reviewer, CI or someone else has the next step. Your open PRs that no agent works on are here too.                                                                          |
| **Done**              | Every PR is merged, or the work is finished and reported. Close its tab from here.                                                                                            |
| **Quiet**             | Nothing known yet.                                                                                                                                                            |

- **Briefs.** When a thread comes to rest, Haiku reads each agent's latest prompt and answer, a
  blocked agent's screen, the thread's PRs (failed checks, review comments nobody answered, a merge
  conflict), with a Linear key its tickets (their state and what blocks them), and a Slack thread
  when a prompt of the thread links one. It says who has
  the next step and why in one sentence, gives up to 3 facts to decide by, and up to 3 replies you
  would likely give. A reply shows the exact text it sends. A brief shows only while its thread is
  as it was when the brief was made: a new turn or a PR change hides it until the next one is in.
- **Agents say it themselves.** lasso adds [`agent-status.md`](agent-status.md) to the system
  prompt of every agent it starts (your own Claude settings stay untouched). Each turn then ends
  with one short status: **Decide** with numbered options, **Need input**, **Waiting** or
  **Done**. The inbox reads that status as it is, with no model in between; Haiku briefs only
  the threads whose agent wrote none, or where an agent is blocked.
- **Opened from an agent,** the page starts on that agent's thread, and Esc takes you back to it.
- **Keys.** The page takes the keyboard while it shows, and a line under it lists the keys.
  Overview: ↑ ↓ move, ↵ opens, Tab switches views, Esc closes. One at a time: ← → change the
  thread, ↑ ↓ pick an answer and ↵ sends it, a number sends that answer at once, O opens the
  agent, P peeks, D dismisses, Esc goes back.
- **Reply** types your own answer to the agent, from its card.
- **Blocked agents.** The card shows the question of the agent's dialog and one button per
  option. A button presses its number only if the agent's screen still shows the same thing.
- **Peek** (P) shows the agent over the page; P or Esc closes it. **Dismiss** hides a card until
  its thread changes.
- **Cost.** A brief is about 3k to 6k tokens on Haiku, and only threads that changed get one.

---

## 🎓 Take the tour

The tour walks you through lasso in two minutes: New work, auto titles, the Context panel,
child agents and how you talk to them. It runs in a demo repo with scripted agents, so it uses no tokens and leaves your
repos alone. Closing the tour removes the demo.

- It opens once, the first time Herdr starts with lasso.
- Open it again any time: `herdr-app do mod.open --name tour`.
- ⌘⇧. does what the tour's button does (Start, Next, Done), so you can present it with one key.

---

## 🤝 How agents talk to each other

No plugin, no MCP server. Three small pieces:

```
parent agent                              child agent (t7)
────────────                              ────────────────
herdr-child "fix the flaky test"    ──▶   starts in a split pane
hc wait --children all              ◀──   done, or blocked
hc read t7                          ◀──   its screen and history
hc send t7 "also update the docs"   ──▶   typed into its prompt
```

| Piece             | From  | What it does                                                                                                                                                                 |
| ----------------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hc`              | Herdr | Every pane is a terminal with an address (`t7`). `send`, `read`, `wait` and `keys` drive it. A child that exits or gets blocked sends its parent a note.                     |
| `herdr-child`     | lasso | Starts Claude as a child of the current agent, places its pane (columns of two on the right) and prints its address. `--worktree <repo> <branch>` gives it its own worktree. |
| `herdr-agents.md` | lasso | Rules every Claude session loads: when to start a child, and how to follow it with `hc`.                                                                                     |

The sidebar mods read the parent links from `hc ls --json`, so children show nested under their parent.
`herdr-worktree-gc` closes a child on its own once its PR is merged, it is idle and its worktree is clean.

### 💬 Prompts that work

You never type `herdr-child` or `hc` yourself. Talk to the parent in plain words, and the rules
in `herdr-agents.md` turn that into commands. These are real prompts from daily use (with names
and tickets taken out).

| Use case                          | Say this to the parent                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 🚢 Ship work across repos         | `make a parent ticket with sub issues for each repo, and make 3 children to implement`                             |
| 🔍 Review and explore in parallel | `start 5 new children reviewing each PR, return all findings in each chat, pareto style`                           |
| ⚡ Quick side tasks               | `side task, read-only, no edits: count the test files per module and report the ones with the fewest. max 5 lines` |
| 🧭 Check in and clean up          | `check the child, are we good to go?` / `mark ready and close child`                                               |
| ↩️ From inside a child            | `send this latest info to the parent and close this child`                                                         |

### 💡 More ideas to try

- **Second opinion:** "when the child's PR is up, start another child to review it and send the findings back to the first one"
- **Try both:** "make 2 children, one tries a fix in the backend, one in the frontend. tell me which is simpler"
- **Test first:** child A writes a failing test, child B makes it pass.
- **Stacked PRs:** child B builds on top of child A's branch.
- **CI watcher:** a cheap Haiku child sends the parent one line when CI turns green or red.
- **Right model per job:** Haiku for counting, Sonnet for routine PRs, Opus for planning.

---

## ⚙️ Your settings: `lasso.json`

All keys are optional. See [`lasso.example.json`](lasso.example.json).

| Key           | What it does                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `workRoot`    | The folder that holds your repos (at depth 1 or 2). `--repo home` means this folder. New work also knows `lasso` and every repo Herdr worked in. |
| `repoAliases` | Short names for long repo names in the sidebar: `{ "my-long-service": "svc" }`.                                                                  |
| `labelRepo`   | Linear label → repo. A ticket with one of these labels opens in that repo at once. Other tickets: Claude picks the repo.                         |
| `repoModel`   | Repo folder name → Claude model for New work in that repo (default Opus): `{ "api": "opus" }`.                                                   |
| `reviewLabel` | The PR label that asks for review. The Context panel says "post for review" until the PR has it.                                                 |
| `autoUpdate`  | `false` stops Herdr pulling lasso by itself.                                                                                                     |
| `ticketWord`  | The word your PR titles use when there is no ticket (for example `TECH`). The inbox leaves it out.                                               |
| `agentStatus` | `false` stops lasso asking its agents to end a turn with a status (see the Work inbox).                                                          |

**Optional:** a Linear API key in `~/.config/herdr-app/linear-key` (or `$LINEAR_API_KEY`) shows
tickets in the Context panel and picks the repo faster in New work.

**Slack:** a brief reads a Slack thread a prompt links, as it is now, through Claude's own Slack
connector (about 6 seconds and half a cent per read, at most every 10 minutes per thread). A
Slack token in `~/.config/herdr-app/slack-token` (or `$SLACK_TOKEN`, with `channels:history`)
is read first when you have one. `slackTool` in `lasso.json` names the connector's read tool
when yours differs from `mcp__claude_ai_Slack__slack_read_thread`. lasso never searches Slack
or reads a channel.

> The usage footer reads Claude Code's login from the keychain and calls the endpoint behind
> `/usage`. That endpoint is not documented and can change.

---

## 🗂️ What is in the repo

The repo is `~/.config/herdr-app` itself. Its `.gitignore` lets in only lasso's files.

| Part                 | What it does                                                                                                               |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `mods/tasks*`        | The sidebar, the Work inbox, the tabs and the pane headers.                                                                |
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
| `layouts/lasso.json` | The layout.                                                                                                                |

---

## 🛠️ Changing lasso

- **Stock clones.** `tasks`, `tasks-pane`, `tasks-spaces` and `tasks-tabs` are clones of
  Herdr's `agents`, `pane`, `spaces` and `tabs`. Keep each `main.js` close to stock: put
  lasso's code in the mod's other files and call it from one-line hooks.
- **lib/.** Shared helpers, one file per topic. Herdr loads a mod only from its own folder, so
  `herdr-mods-sync share` copies `lib/` into each mod as `mods/<mod>/lib/` (git ignores the
  copies; `install.sh` and `npm test` make them). Edit `lib/`, never a copy.
- **After a Herdr update.** `herdr-mods-sync status` shows which clones are behind.
  `herdr-mods-sync merge` merges the stock changes in and leaves conflicts as markers.
- **Breaking changes.** When a change would break an existing install (a renamed layout, mod,
  key section or `lasso.json` key), add `migrations/<next number>-<what>.zsh` in the same
  commit. `lasso-update` runs each one once per machine after a pull. Exit 0 when done or
  nothing to do, anything else to retry next pull. It must be safe on a fresh install, and it
  never asks a question.
  Nothing is committed, and `git checkout mods` undoes it.

- **Releases.** release-please keeps one open release PR with every `feat:`/`fix:` since the
  last release. Run `/lasso-release` in Claude to turn it into readable notes and merge it: that
  tags the version, updates `CHANGELOG.md` and publishes a GitHub Release.

### Test

Node is needed only for these (`npm install` first).

| Command                                           | What it checks                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `herdr-app check ~/.config/herdr-app/mods/<name>` | Herdr loads and renders one mod.                                                                  |
| `npm test`                                        | The Context panel rules and the title rules (every `*.test.mjs`).                                 |
| `npm run lint`                                    | oxlint, with its default rules.                                                                   |
| `npm run fmt:check`                               | oxfmt formatting. `npm run fmt` fixes it. The stock `main.js` files are left as Herdr wrote them. |
| `herdr-new-work-test`                             | The New work flow, end to end. Herdr must be running.                                             |
