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

**Easiest:** paste this into Claude Code. It checks what is missing, installs lasso and helps
you connect Slack and Linear:

```
Set up lasso by following https://github.com/robertbenjamin/lasso/blob/main/SETUP.md
```

**Or by hand.** You need macOS with [Homebrew](https://brew.sh), Herdr 0.1.18 or later (started
once), Claude Code logged in with claude.ai, and the GitHub CLI logged in (`gh auth login`). Then:

```sh
gh repo clone robertbenjamin/lasso /tmp/lasso && /tmp/lasso/install.sh
```

It asks for the folder that holds your repos, backs up your Herdr setup first and is safe to run
again. It never replaces your own mods, scripts, shortcuts or settings without asking. **Undo:** in Herdr, ⌘⇧P then **Undo lasso**.
It quits Herdr, puts back your setup from before lasso and opens Herdr again.
Then switch to Herdr: a two-minute tour opens by itself.

**Updates** are automatic: Herdr pulls lasso when it starts and every hour. Panels you add to
lasso's layout stay. When your own edit to a lasso file blocks an update, Herdr tells you.

### 🔌 Connect Linear and Slack

lasso expects both: without them, the features below don't work. The installer helps you connect
them, `herdr-connect` checks them, and [`SETUP.md`](SETUP.md#3-connect-linear-and-slack) has the steps.

| Service   | What needs it                                       | How                                                                                                                            |
| --------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 🎫 Linear | Tickets in the Context panel and the Inbox          | Create a personal API key in Linear, run `herdr-connect linear` and paste it                                                   |
| 💬 Slack  | Linked Slack threads in the Inbox and Context panel | [Connect Slack](https://claude.ai/new#customize/connectors?q=slack) in claude.ai. No connector? A token: `herdr-connect slack` |

---

## ✨ What you get

|     | Feature            | What it does                                                                                                    |
| --- | ------------------ | --------------------------------------------------------------------------------------------------------------- |
| 🆕  | **New work** ⌘⇧N   | Paste a Linear ticket, a PR link or a note. Claude starts in a fresh worktree of the right repo.                |
| 🧭  | **Sidebar**        | Agents grouped by kind (Recurring, Ship, Review, Side), with live status and their child agents nested.         |
| 📥  | **Work inbox** ⌘K  | The threads that need you, one at a time: what each asks, with the replies that fit as buttons.                 |
| 🔗  | **Context panel**  | The task's link (a Slack thread gets a short summary), its ticket, PRs and branch. One click jumps to a prompt. |
| 📊  | **Usage footer**   | Your Claude usage for the 5 hour and the weekly window.                                                         |
| 🤝  | **Agent teamwork** | Agents start child agents in split panes and talk to them. See below.                                           |

### 📥 The Work inbox

⌘K, or the Work row in the sidebar. One thread that needs you at a time, the most urgent first:
why, the facts to decide by and the answers as buttons. A line under it lists the keys.

- **Agents say where they stand.** Every agent lasso starts ends a turn with a short status
  ([`agent-status.md`](agent-status.md)): **Decide**, **Need input**, **Waiting** or **Done**.
  The inbox shows it as is. `"agentStatus": false` in `lasso.json` turns it off.
- **Haiku briefs the rest:** threads with no status, or a blocked agent. It reads the prompts,
  the PRs, linked tickets and Slack threads. About 3k to 6k tokens, only when a thread changed.

---

## 🎓 Take the tour

A two-minute demo of New work, the Context panel and child agents, with scripted agents in a
demo repo: no tokens, your repos untouched. It opens on the first start. Again any time:
`herdr-app do mod.open --name tour`. ⌘⇧. presses its button, so you can present it with one key.

---

## 🤝 How agents talk to each other

You never type these commands. Talk to the parent in plain words, and the rules in
[`herdr-agents.md`](herdr-agents.md) turn that into:

```
parent agent                              child agent (t7)
────────────                              ────────────────
herdr-child "fix the flaky test"    ──▶   starts in a split pane
hc wait --children all              ◀──   done, or blocked
hc read t7                          ◀──   its screen and history
hc send t7 "also update the docs"   ──▶   typed into its prompt
```

### 💬 Prompts that work

| Use case                          | Say this to the parent                                                                                             |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 🚢 Ship work across repos         | `make a parent ticket with sub issues for each repo, and make 3 children to implement`                             |
| 🔍 Review and explore in parallel | `start 5 new children reviewing each PR, return all findings in each chat, pareto style`                           |
| ⚡ Quick side tasks               | `side task, read-only, no edits: count the test files per module and report the ones with the fewest. max 5 lines` |
| 🧭 Check in and clean up          | `check the child, are we good to go?` / `mark ready and close child`                                               |
| ↩️ From inside a child            | `send this latest info to the parent and close this child`                                                         |

---

## ⚙️ Your settings: `lasso.json`

All keys are optional. See [`lasso.example.json`](lasso.example.json).

| Key           | What it does                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `workRoot`    | The folder that holds your repos (at depth 1 or 2). `--repo home` means this folder. New work also knows `lasso` and every repo Herdr worked in. |
| `repoRoots`   | Folders that hold your repos, when they are not all in `workRoot`: `["~/code", "~/work"]`. Replaces `workRoot` for finding repos, not for home. |
| `repoAliases` | Short names for long repo names in the sidebar: `{ "my-long-service": "svc" }`.                                                                  |
| `labelRepo`   | Linear label → repo. A ticket with one of these labels opens in that repo at once. Other tickets: Claude picks the repo.                         |
| `repoModel`   | Repo folder name → Claude model for New work in that repo (default Opus): `{ "api": "opus" }`.                                                   |
| `reviewLabel` | The PR label that asks for review. The Context panel says "post for review" until the PR has it.                                                 |
| `autoUpdate`  | `false` stops Herdr pulling lasso by itself.                                                                                                     |
| `ticketWord`  | The word your PR titles use when there is no ticket (for example `TECH`). The inbox leaves it out.                                               |
| `agentStatus` | `false` stops lasso asking its agents to end a turn with a status (see the Work inbox).                                                          |
| `slackTool`   | The Slack connector's read tool, when yours is not `mcp__claude_ai_Slack__slack_read_thread`.                                                    |

> The usage footer reads Claude Code's login from the keychain and calls the endpoint behind
> `/usage`. That endpoint is not documented and can change.

Changing lasso? See [`CONTRIBUTING.md`](CONTRIBUTING.md).
