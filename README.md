<div align="center">

```
╦  ┌─┐┌─┐┌─┐┌─┐
║  ├─┤└─┐└─┐│ │
╩═╝┴ ┴└─┘└─┘└─┘
```

**Run a whole team of Claude Code agents from one Herdr window.**

Paste a ticket, get an agent in its own worktree. A sidebar shows who is working, who needs you
and which PR is waiting.

</div>

---

## 🚀 Setup

Paste this into Claude Code. It checks what is missing, installs lasso and offers to connect
Linear (optional):

```
Set up lasso by following https://github.com/robertbenjamin/lasso/blob/main/SETUP.md
```

Then switch to Herdr. A two-minute tour opens by itself.

<details><summary>Set up by hand instead</summary>

You need macOS with [Homebrew](https://brew.sh), Herdr 0.1.18 or later (started once), Claude
Code logged in with claude.ai, and the GitHub CLI logged in (`gh auth login`). Then:

```sh
gh repo clone robertbenjamin/lasso /tmp/lasso && /tmp/lasso/install.sh
```

Linear is optional. Without it, the features below are off. `herdr-connect` checks it, any
time.

| Service   | What needs it                | How                                                                          |
| --------- | ---------------------------- | ---------------------------------------------------------------------------- |
| 🎫 Linear | Tickets in the Context panel | Create a personal API key in Linear, run `herdr-connect linear` and paste it |

</details>

### 🛟 Safe for your Herdr setup

- **Backs up first.** It never replaces your own mods, scripts, shortcuts or settings without asking.
- **Updates itself** when Herdr starts and every hour. Panels you added stay.
- **Undo any time:** in Herdr, ⌘⇧P then **Undo lasso** puts your setup from before lasso back.

---

## ✨ What you get

|     | Feature            | What it does                                                                                                                                                                                          |
| --- | ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 🆕  | **New work** ⌘⇧N   | Paste a Linear ticket, a PR link or a note. Claude starts in a fresh worktree of the right repo.                                                                                                      |
| 🧭  | **Sidebar**        | Agents grouped by kind (Ship, Review, Other), with live status, child agents nested and pinned agents on top.                                                                                         |
| 🔗  | **Context panel**  | The agent's Linear ticket, GitHub PR and Slack thread: found by itself, or pasted with its + buttons. Links open in their apps; a Slack thread shows its channel when Claude's Slack connector is on. |
| 📊  | **Usage footer**   | Your Claude usage for the 5 hour and the weekly window. It uses the undocumented endpoint behind `/usage`, so it can break.                                                                           |
| 🤝  | **Agent teamwork** | Agents start child agents in split panes and talk to them. See below.                                                                                                                                 |
| 🔍  | **Screen zoom**    | Each screen keeps its own zoom: move Herdr to your monitor and back, and the size you set there returns.                                                                                              |
| 🎓  | **Tour**           | Scripted demo, no tokens, your repos untouched. Again any time: `herdr-app do mod.open --name tour`. ⌘⇧. presses its button, so you can present with one key.                                         |

---

## 🤝 How agents talk to each other

You never type these commands. Talk to the parent in plain words, and the rules in
[`herdr-agents.md`](herdr-agents.md) turn that into:

```
parent agent                              child agent (t7)
────────────                              ────────────────
herdr-child "fix the flaky test"    ──▶   starts in its own tab
hc wait --children all              ◀──   done, or blocked
hc read t7                          ◀──   its screen and history
hc send t7 "also update the docs"   ──▶   typed into its prompt
```

**Prompts that work:**

- 🚢 `make a parent ticket with sub issues for each repo, and make 3 children to implement`
- 🔍 `start 5 new children reviewing each PR, return all findings in each chat, pareto style`
- ↩️ From inside a child: `send this latest info to the parent and close this child`

---

<details><summary>⚙️ Settings: <code>lasso.json</code> (all optional)</summary>

See [`lasso.example.json`](lasso.example.json). The Linear and GitHub chips in the sidebar have
switches in Herdr's **Settings > Look** instead.

| Key           | What it does                                                                                                                                     |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `workRoot`    | The folder that holds your repos (at depth 1 or 2). `--repo home` means this folder. New work also knows `lasso` and every repo Herdr worked in. |
| `repoRoots`   | Folders that hold your repos, when they are not all in `workRoot`: `["~/code", "~/work"]`. Replaces `workRoot` for finding repos, not for home.  |
| `repoAliases` | Short names for long repo names in the sidebar: `{ "my-long-service": "svc" }`.                                                                  |
| `labelRepo`   | Linear label → repo. A ticket with one of these labels opens in that repo at once. Other tickets: Claude picks the repo.                         |
| `repoModel`   | Repo folder name → Claude model for New work in that repo (default Opus): `{ "api": "opus" }`.                                                   |
| `reviewLabel` | The PR label that asks for review. The Context panel says "post for review" until the PR has it.                                                 |
| `autoUpdate`  | `false` stops Herdr pulling lasso by itself.                                                                                                     |
| `ticketWord`  | The word your PR titles use when there is no ticket (for example `TECH`). The sidebar leaves it out.                                             |
| `agentStatus` | `false` stops lasso asking its agents to end a turn with a status ([`agent-status.md`](agent-status.md)).                                        |
| `maintainer`  | `true` warns when lasso's Herdr clones are behind Herdr. Only for whoever merges Herdr updates into lasso.                                       |

</details>

Changing lasso? See [`CONTRIBUTING.md`](CONTRIBUTING.md).
