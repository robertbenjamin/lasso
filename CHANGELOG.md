# Changelog

## [0.6.0](https://github.com/robertbenjamin/lasso/compare/v0.5.0...v0.6.0) (2026-12-24)

### 🔍 Each screen keeps its own zoom

Set the zoom once on your laptop and once on your monitor. When you move Herdr between them, the right size comes back by itself in a second or two.

## [0.5.0](https://github.com/robertbenjamin/lasso/compare/v0.4.1...v0.5.0) (2026-12-23)

### 🧭 Linear tickets in the sidebar

Each agent's row now shows its Linear ticket next to its PR. Click it to open the ticket. A narrow sidebar shows only the PR, so the title keeps its room. Thanks to @alxmllr for building this!

<img width="415" alt="The Agents list in the sidebar, with Linear ticket and GitHub PR chips on its rows" src="https://github.com/robertbenjamin/lasso/releases/download/v0.5.0/sidebar.png" />

### 🎛️ Choose what the sidebar shows

Two new switches in Settings > Look hide the Linear tickets or the GitHub PRs. Both are on by default.

### Smaller things

- 🧭 A new worktree's space gets its repo's name even while Herdr is behind another window
- 🆕 New work, the sort menu and the welcome dialog have clean rounded corners

<details><summary>📜 All commits</summary>

- [83419d6](https://github.com/robertbenjamin/lasso/commit/83419d6154aab3b269d3f2f0c8462f0d2b8b7836) feat: the sidebar shows each agent's Linear ticket next to its PR (#17)
- [889cde6](https://github.com/robertbenjamin/lasso/commit/889cde6c2063a01eb57c373f043c10a4cb23b0ae) fix: a new worktree space gets its repo's name while Herdr is covered
- [ae4c9e3](https://github.com/robertbenjamin/lasso/commit/ae4c9e36154344827399901c7a291fc26741a68d) fix: no square tips behind the rounded corners of New work, the sort menu and the welcome dialog

</details>

## [0.4.1](https://github.com/robertbenjamin/lasso/compare/v0.4.0...v0.4.1) (2026-12-22)

### 🧭 Linear review links work everywhere

Paste a Linear review link into New work, the Context panel or a prompt, and lasso finds its GitHub PR. New work opens it on the PR's branch.

### 🤖 Agents say clearly who goes next

Each turn ends with Decide, Blocked, Waiting, Next up or Done, each with its own emoji. Done now means the whole thread is finished and safe to close, and choices use letters so they never clash with numbered lists.

### Smaller things

- 🔄 Auto-update no longer hangs on a connection that dies, for example after sleep
- 🧭 Someone else's PR now counts as Review in the sidebar
- 🆕 New work shows Opus and Sonnet 5.6

<details><summary>📜 All commits</summary>

- [61f619e](https://github.com/robertbenjamin/lasso/commit/61f619ed8737c72fa3fe3c3811abd97a186023cc) fix: the lockfile keeps one project name in every folder
- [7755958](https://github.com/robertbenjamin/lasso/commit/775595865455cd4e723d54157bcc3fc039d79fb8) fix: lasso-pull drops a dead SSH connection instead of waiting for good
- [51f9005](https://github.com/robertbenjamin/lasso/commit/51f90056a5392e00704604603ffa1a88d324f054) fix: herdr-new-work-test knows Claude's new trust question
- [513d315](https://github.com/robertbenjamin/lasso/commit/513d3158ebec8f23f0ca05a90af2b8c18fe55600) fix: New work opens a Linear review link on its PR's branch
- [07d5c29](https://github.com/robertbenjamin/lasso/commit/07d5c298609b587e260098697bff59233461baf6) fix: the Context panel's link field takes a Linear review link
- [8871cc7](https://github.com/robertbenjamin/lasso/commit/8871cc711e7d0f2f9060ae4dd34e29aa1258375d) fix: someone else's PR counts as Review in the sidebar
- [02dfe70](https://github.com/robertbenjamin/lasso/commit/02dfe703bc38b2dcfacdc4311bfa43d2a2f6f2de) fix: a Linear review link links its GitHub PR
- [af5e838](https://github.com/robertbenjamin/lasso/commit/af5e8380d4f2788bf860f4bf1b3dcaaea0a41c6a) fix: Need input is now Blocked, and every turn ending has an emoji
- [dd904e0](https://github.com/robertbenjamin/lasso/commit/dd904e0285164c844b5c0806879f1927f78fc0de) fix: the Done ending gets a finish flag
- [66af055](https://github.com/robertbenjamin/lasso/commit/66af05541097112045e91f1078a9a33321e25cd7) fix: agents end with Next up when something is left, and Done only when the thread is finished
- [dc66dd8](https://github.com/robertbenjamin/lasso/commit/dc66dd8ef46e5f011eab0104529d08910dcd2182) fix: agents say when a whole thread is finished and safe to close
- [0ee492b](https://github.com/robertbenjamin/lasso/commit/0ee492beb0691eb782d26f513530eab2fcb68591) fix: New work shows Opus and Sonnet 5.6
- [3176d03](https://github.com/robertbenjamin/lasso/commit/3176d03876fe240a9b73ae6775e9c7b8e5cc4140) fix: decision options use letters, so they never clash with numbered findings
- [bf93c26](https://github.com/robertbenjamin/lasso/commit/bf93c26f7c1078d7738f84ade97545b4f125c9da) fix: the 0.4.0 notes link GitHub's event streams post
- [feab097](https://github.com/robertbenjamin/lasso/commit/feab0974426586c4ed7d8d6f1b9bfdd3da6a2935) fix: the 0.4.0 notes name GitHub's event streams

</details>

## [0.4.0](https://github.com/robertbenjamin/lasso/compare/v0.3.0...v0.4.0) (2026-12-09)

### 🎨 Herdr's new look

lasso follows Herdr 0.1.21's sheet design: the layout, tabs and pane headers match it, and the Spaces and Agents lists and the Context panel sit flat on the sheet, like Herdr's own Files and Changes.

### 🗂️ The Work inbox is gone

The Work row and the Work inbox (⌘K) are removed. The Agents list shows who needs you.

### 🤖 Child agents start in their own tab

Each child agent opens in its own background tab, and several children start at the same time. Ask for "inline" to put one beside its parent as before. Any agent with sub-agents now folds in the sidebar, at every depth.

### 🧠 PR checks and reviews show at once

lasso listens to GitHub's new [event streams](https://github.blog/changelog/2026-11-17-github-event-streams-is-now-in-preview/) (`gh event listen`) for each PR an agent works on, so the Context panel shows new checks and reviews the moment they land, not at the next poll. Without event streams (an older `gh`, or an account without the preview) it polls as before.

### Smaller things

- 📦 Worktree cleanup also removes lasso branches left with no worktree, and merged worktrees that are behind their PR
- 🤖 A new agent's tab shows Auto until its first prompt is read, within a second
- 🔄 Only the maintainer sees the behind-Herdr toast and install warning
- 🎓 Tour cards no longer cover the agent's text or the prompt it types

## [0.3.0](https://github.com/robertbenjamin/lasso/compare/v0.2.0...v0.3.0) (2026-12-03)

### 📦 Claude can install lasso for you

Paste the one line from the README and Claude walks you through setup, with Linear and Slack optional. Install keeps your own keys, settings, mods and scripts, backs up all it replaces, and **Undo lasso** in the command palette puts your old setup back.

### 🧠 Link a ticket, PR and Slack thread to each agent

The Context panel has a link button for each one: it links the link you copied at once, or opens a field to paste it. Its cards show the Linear ticket, whose PR it is with its reviews and checks, and the Slack thread's start and latest reply.

### 📌 Pin replaces the Recurring kind

Pin to top is the first row of an agent's menu, and agents in tabs you had set to Recurring are pinned for you. The Side kind is now called Other.

### 🔄 Updates keep your changes

Updates keep the panels you added to lasso's layout and never overwrite your own mods. When your own edit or commit blocks an update, Herdr tells you why, and lasso now updates within minutes after your Mac wakes.

### Smaller things

- 🆕 New work shows a Starting row at the top of Agents
- 🧠 The Context panel's conversation is a timeline that breathes while the agent works
- 🤖 Agents groups open and close like a drawer, and rows slide to their new place
- 🧭 Scrolling the Spaces list no longer snaps back to the active space
- 📦 Worktree cleanup keeps commits you made after a PR merged


## [0.2.0](https://github.com/robertbenjamin/lasso/compare/v0.1.0...v0.2.0) (2026-11-30)

### 🗂️ Work is now an Inbox
The Work page (⌘K) shows the one agent that needs you most, with a short summary of what it asks. Answer, reply or peek right from the card. Summaries read the agent's PRs, Linear tickets and linked Slack threads. Your layouts move over on update.

### 🤖 Agents say where they stand
Agents that lasso starts end each turn with Decide, Need input, Waiting or Done, so you see who has the next step. Turn it off with `"agentStatus": false`.

### 🧭 A tidier sidebar
Fold Spaces (⌘⇧B) and Agents. The Work row counts what needs you.

### Smaller things
- 🤖 A Review kind, and auto kinds that spot reviews, tickets and child-agent PRs
- 🆕 New work sends your text as typed, and works with Spaces hidden
- 🔄 Auto update no longer logs git errors when lasso reloads
- 🏷️ lasso now has versioned releases

<details><summary>📜 All commits</summary>

- [70f41a7](https://github.com/robertbenjamin/lasso/commit/70f41a7b0eea9415961e73aa0f96645d374d88cd) fix: a Slack read for a brief never posts: it ignores your permission mode and the connector's write tools are denied
- [e2c0213](https://github.com/robertbenjamin/lasso/commit/e2c021334b4ad011bcbf2cef3e45f6b5cecd8aae) fix: the Inbox sees a merge conflict when the base branch moves on, not only when the PR itself changed
- [98e83b9](https://github.com/robertbenjamin/lasso/commit/98e83b948a0cbdfc9d3f04e547bcb7b5c3d2508d) fix: lib keeps only what two mods share, one topic per file; the Inbox's rules and dialog parsing, and lasso-data's tickets, handoff and Slack API live in their own mod
- [d76f707](https://github.com/robertbenjamin/lasso/commit/d76f7071f387ebfa0b3b4b9f1a408c82c7a41109) fix: the Work row and the Work inbox are their own mod, mods/inbox, and a migration points your own layouts at it
- [2e2a12e](https://github.com/robertbenjamin/lasso/commit/2e2a12e825e84a56906b731ff6e5860d7558e8f0) fix: the small shared controls (button, key chip, open a link) get their own lib file, apart from cards
- [42ae469](https://github.com/robertbenjamin/lasso/commit/42ae4696689a010787bea1a543756188d099b6e7) fix: blocked agents' screens refresh in their own 10 s loop, so a slow brief never makes the Inbox refuse a key, and a brief call times out
- [1c33409](https://github.com/robertbenjamin/lasso/commit/1c33409ec54dcce55a20825da8042f2c4e4b4fbe) fix: the Inbox and the sidebar keep their own state as inbox.* and sidebar.*, and the Inbox prunes it when it writes, not while it draws
- [c21013b](https://github.com/robertbenjamin/lasso/commit/c21013b97369169706efb5e6ce0faae12245551c) fix: the Inbox and its rules share one copy of the PR checks, and ready to merge needs green CI
- [6165970](https://github.com/robertbenjamin/lasso/commit/6165970dff03b632d8964e45f6479f251e5598ed) fix: remove dead Inbox fields and exports, forget Slack threads that are gone, and fix stale docs
- [231a1d8](https://github.com/robertbenjamin/lasso/commit/231a1d8da3f04e639d6f50bb78847176bc980939) fix: format the files oxfmt --check flagged
- [bbfe265](https://github.com/robertbenjamin/lasso/commit/bbfe2654c75c2b35c589f87220c8ababe37d4516) fix: a Slack thread is read through the connector only for a brief Haiku makes, and a failing read backs off
- [6117c1b](https://github.com/robertbenjamin/lasso/commit/6117c1bdae06799c450d864a4bc7970abd48c86e) fix: agents end with Done, not Decide, when only optional follow-ups are left
- [9f12408](https://github.com/robertbenjamin/lasso/commit/9f1240822f57f1847902e893441ae3495ef14e3c) fix: closing the Work page after a click or a tab switch keeps the focus where you went
- [9f9dab7](https://github.com/robertbenjamin/lasso/commit/9f9dab74e19d7a089439998e3affcead6e6427ea) fix: Enter no longer approves a blocked agent's dialog, nothing is picked until an arrow key
- [f073a06](https://github.com/robertbenjamin/lasso/commit/f073a06aba79c29fc216ecba1ecb8bf43b550ead) fix: on the Work page the sidebar selects the thread the card shows, and the card names it as the sidebar does
- [ef85825](https://github.com/robertbenjamin/lasso/commit/ef858254e6a73500307e40954fc9d5c410ded756) fix: the Work inbox shows one thread at a time only, the overview is gone
- [21e3ded](https://github.com/robertbenjamin/lasso/commit/21e3ded5f2abb8ed3e9f18d7547e52d4796a4d9e) fix: a brief tells 'asked and waiting' from 'not asked yet', and a step you put off shows as a maybe
- [adc1517](https://github.com/robertbenjamin/lasso/commit/adc151765e35b30e36fe39860eaad1d5c85ca224) feat: a brief reads the top agent's whole answer and its prompt, and may say it is not sure
- [0bb8e1b](https://github.com/robertbenjamin/lasso/commit/0bb8e1b4128ea9ba85859cc8424be3b4a0e3cc03) fix: the Inbox reads a plain cursor dialog such as 'trust this folder', and the agent status can be turned off
- [b39b46e](https://github.com/robertbenjamin/lasso/commit/b39b46e5a2478e8ed261b9e32f96c1851b86d79e) feat: agents lasso starts end each turn with a short status, and the Inbox reads it as it is
- [bfe8487](https://github.com/robertbenjamin/lasso/commit/bfe8487920affce43ab4f3bb4d5e0fed8ed5e043) feat: a brief reads a linked Slack thread live through Claude's own Slack connector
- [b7c8db1](https://github.com/robertbenjamin/lasso/commit/b7c8db1519bdad2b78a6fa2dd6eccf4e4c1139e6) feat: a brief reads a Slack thread when a prompt of the thread links one
- [d2fab38](https://github.com/robertbenjamin/lasso/commit/d2fab3805a1c6f0345ca82447ec30be89a035237) fix: a thread that needs you lights up as one block in the overview
- [227053a](https://github.com/robertbenjamin/lasso/commit/227053a21a0b2fc484b1d2f33c46fe127401cb10) fix: an answered thread leaves 'Needs you' at once and returns when its agent is done
- [77bc1a7](https://github.com/robertbenjamin/lasso/commit/77bc1a76c4d65e4f34c27c3fd7f6ad27348bd22f) fix: drop an import the removed 'next' command left behind
- [75733f0](https://github.com/robertbenjamin/lasso/commit/75733f0ca50f765d83450a7c01d3fc5faffb65e6) fix: the 'go to what needs you next' key and command are gone
- [7287939](https://github.com/robertbenjamin/lasso/commit/7287939dab9f055dce19601c4ca091686439686e) fix: a peek closed with its own button is noticed at the next press on the Inbox
- [85571e0](https://github.com/robertbenjamin/lasso/commit/85571e003fdec456240135f494627a7d467f2913) fix: what the Inbox's buttons and keys do has its own file
- [efec01a](https://github.com/robertbenjamin/lasso/commit/efec01ac2448f756786ca79c16e50519080af896) fix: the README says what a brief reads and gives, and how the Inbox hands off to an agent
- [b8b4b01](https://github.com/robertbenjamin/lasso/commit/b8b4b01198372fb2567cd37132d2226f08d938f0) fix: text with inline code keeps its own color and size in the Inbox
- [46c65fc](https://github.com/robertbenjamin/lasso/commit/46c65fc0bc06920bfb14883b8e8e40e7a609c9a0) feat: a brief reads the thread's Linear tickets, and code and ticket names show as inline code
- [9307607](https://github.com/robertbenjamin/lasso/commit/93076075540c141b1f6715d3d9bd466a4696bafa) fix: the answer that shows as picked is the one enter sends
- [b27035c](https://github.com/robertbenjamin/lasso/commit/b27035c1ec82dea629f544dc7f89ba9278ff43b9) feat: in the one-at-a-time view the arrow keys pick an answer and enter sends it
- [6feb864](https://github.com/robertbenjamin/lasso/commit/6feb86439a8d0c4fc6f3700d980f89438cecfe86) fix: the Inbox keeps the keyboard after a peek closes
- [00b4e59](https://github.com/robertbenjamin/lasso/commit/00b4e59f2f4b38f07802173aa2cb985c2d665261) feat: a brief gives up to three facts for the decision, and the inbox opens on the thread you came from
- [dfbb7da](https://github.com/robertbenjamin/lasso/commit/dfbb7daf2b140982669c57aace9b9a1f48b4f678) fix: the one-at-a-time card says why in one sentence, peek closes with P or Esc, and both views share a column
- [9e4361f](https://github.com/robertbenjamin/lasso/commit/9e4361f7866c744c37118090dd23a6eb28b22f70) fix: a count in the Inbox has a name, not a letter
- [7384ee4](https://github.com/robertbenjamin/lasso/commit/7384ee4463e156b010b20434d7651a08752c08c4) fix: one line under the Inbox holds its other actions, for the pointer and the keyboard alike
- [40922ca](https://github.com/robertbenjamin/lasso/commit/40922ca8eee1242bc48244fe317b11e5f9967f4c) fix: a thread under Working shows the working dot, also when one of its agents has finished
- [1e60e7d](https://github.com/robertbenjamin/lasso/commit/1e60e7da73917bf6650c3928657c455418b7b564) fix: the Inbox's keys are tested, and Close shows only on the row you point at
- [9b4d37b](https://github.com/robertbenjamin/lasso/commit/9b4d37b049988bc6bab204dae5b7f1f403d8139c) fix: answers in the Inbox are wide buttons on one edge, with their note underneath
- [202b8d9](https://github.com/robertbenjamin/lasso/commit/202b8d95521f91ebc812bb0533a3634787c9e737) feat: the Inbox takes the keyboard, and text that does not fit fades out with no dots
- [cd26f54](https://github.com/robertbenjamin/lasso/commit/cd26f54ca06ed7b793eb04b7cda0865dfdbc2314) fix: a brief stays steady from one run to the next, and an optional offer no longer calls you
- [6cd5841](https://github.com/robertbenjamin/lasso/commit/6cd58414ac5aa8feb743b3fd81d1371b9e081fbb) fix: the Inbox drops two guesses, and its rows have their own file and tests
- [54d2c6d](https://github.com/robertbenjamin/lasso/commit/54d2c6de780d219779d927baec25d4247d6e1fbc) feat: the Inbox has two views, an overview and one thread at a time, and its actions are real buttons
- [70ca93c](https://github.com/robertbenjamin/lasso/commit/70ca93cca0589d33caaa0002b3ca5398895e40d3) feat: the Inbox knows a PR's failed checks, its unanswered review comments and a merge conflict
- [d6076dc](https://github.com/robertbenjamin/lasso/commit/d6076dc957eac59cfe3cd54aec5a3e0b24079d05) feat: reply to an agent from its Inbox card, peek at it, and jump to what needs you next (cmd-J)
- [d45e417](https://github.com/robertbenjamin/lasso/commit/d45e4177f19b257ca76cb30aa088165cedf49582) feat: the Inbox is drawn with the Context panel's cards, and a brief says who has the next step
- [cfa253a](https://github.com/robertbenjamin/lasso/commit/cfa253a95214df3e61e1e93b9c66559c539a92b5) fix: a blocked agent's card shows its whole dialog, not only the last 10 lines
- [7e68cc3](https://github.com/robertbenjamin/lasso/commit/7e68cc384246e2cccf2b1ec84e8bdc76c19c88a1) feat: the sidebar's Work row counts the threads that need you, as the Inbox lists them
- [c98c3d5](https://github.com/robertbenjamin/lasso/commit/c98c3d544811c24154b24722a06e88607907a9be) feat: a blocked agent's dialog shows in the Inbox with one button per option
- [d212c53](https://github.com/robertbenjamin/lasso/commit/d212c5335eb534b5e7f0444cc15d07c91f80dc94) feat: the Work page is an Inbox: threads that need you first, with a Haiku brief of what each asks
- [126ed7c](https://github.com/robertbenjamin/lasso/commit/126ed7cceba48fb50d9e820d2588e2bf42c0f8ee) fix: start a child agent only when asked, for several PRs or for a side task, not for one PR
- [338019b](https://github.com/robertbenjamin/lasso/commit/338019b8d2d95b9d671753e983033baac82e82d3) fix: auto update runs one pull at a time, so a pull that reloads lasso no longer logs git errors
- [d3e96d4](https://github.com/robertbenjamin/lasso/commit/d3e96d4718eb2f16c61c3c0dc72b99ed02c43d17) feat: release notes put the biggest changes first and mark each area with an emoji
- [020fe34](https://github.com/robertbenjamin/lasso/commit/020fe345a934beb2934872d4763674e6b8d1208a) fix: state lasso's principles and where rules go
- [04c7b3f](https://github.com/robertbenjamin/lasso/commit/04c7b3f54df67111eb0f7fbe06a9d0c84cf3a931) fix: move lasso's commit rules into its CLAUDE.md and limit --space to user requests
- [132aaf5](https://github.com/robertbenjamin/lasso/commit/132aaf530cffbd9d8f3384a836bc1ba7d08b893a) fix: name the words for parent, child and stacked agents
- [2996eea](https://github.com/robertbenjamin/lasso/commit/2996eeab7e907cdf75ac734b882a635d4c2cad88) feat: a tab whose child agents made PRs counts as Ship
- [2ac4539](https://github.com/robertbenjamin/lasso/commit/2ac4539d8b5f1c6948474d2dd9f28b31f29a1d01) feat: auto kinds see reviews (PRs you are asked to review or reviewed) and tickets the first prompt asks to build
- [10ceecf](https://github.com/robertbenjamin/lasso/commit/10ceecf79185a8874795145794af4d39aa321d0f) fix: New work sends your text as typed, with no Implement or Review template around it
- [d7e9288](https://github.com/robertbenjamin/lasso/commit/d7e92880799f3533795e99dbe192a150dca1a679) fix: folding Spaces ends a space's hover, so the Agents list no longer stays dimmed
- [52e5392](https://github.com/robertbenjamin/lasso/commit/52e5392a54789db74caf331c33c138cce1997410) feat: a Review kind for agents, picked by auto when the session title starts with "Review"
- [cd79d4d](https://github.com/robertbenjamin/lasso/commit/cd79d4d47b53dc4ade4d57d18b2aab6da1dfb4b6) feat: Agents folds like Spaces, and both section headers share one height, alignment and action button
- [d594c67](https://github.com/robertbenjamin/lasso/commit/d594c67da1658321ae43be10e12ef8ab5e7b9847) fix: the Spaces list folds like a collapsible section: chevron and title in its header, which stays, with + still on the right
- [c7f4628](https://github.com/robertbenjamin/lasso/commit/c7f4628365c6bc9d1063960fb34825e252207309) fix: the Spaces list folds with a chevron after its title, not a – beside +, and unfolds from "Spaces ›" in the Agents header
- [98e7c1c](https://github.com/robertbenjamin/lasso/commit/98e7c1c6dafb5f952de943e7d30a6d99ec7a5584) feat: hide the Spaces list from its header (–) or ⌘⇧B, and bring it back from the Agents header
- [3a017d3](https://github.com/robertbenjamin/lasso/commit/3a017d3d7bcdcca9d1cc280839631a250fc2c49c) fix: New work jobs run in lasso-data, so ⌘⇧N works with the Spaces list hidden
- [fb3cac2](https://github.com/robertbenjamin/lasso/commit/fb3cac2f9598de41829e25d6e58a971cfa9240b4) feat: lasso has releases: release-please keeps a release PR, and /lasso-release turns it into readable notes

</details>
