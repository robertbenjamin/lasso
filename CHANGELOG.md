# Changelog

## [0.4.0](https://github.com/robertbenjamin/lasso/compare/v0.3.0...v0.4.0) (2026-12-09)


### Features

* a lasso-herdr-update skill brings lasso up to date with a new Herdr, and only the maintainer ("maintainer": true in lasso.json) gets the behind-Herdr toast and install warning ([36a1a47](https://github.com/robertbenjamin/lasso/commit/36a1a47da3c18ef2aca9ae1cd429612a199024bd))
* any agent with sub-agents folds in the sidebar, at every depth, not only the top parent ([2e6b3eb](https://github.com/robertbenjamin/lasso/commit/2e6b3eb4de6b85108c2b0dcbcda8140b5fb6501d))
* GitHub tells lasso when an agent's PR changes, so its checks and reviews show at once ([888f4a6](https://github.com/robertbenjamin/lasso/commit/888f4a6f5aff84e06b093cb7dd8ca151b04668c0))
* herdr-child opens each child in its own background tab, and --inline (the tour, or when you ask) puts it beside the parent as before ([4b8bc51](https://github.com/robertbenjamin/lasso/commit/4b8bc515f06116c2c4228c4d936ed0c5c3cd22f6))
* Herdr's new look: the layout, the tabs and the pane headers follow Herdr 0.1.21's sheet design ([bb09f49](https://github.com/robertbenjamin/lasso/commit/bb09f49b0d351aef705acac64d086d3f5533aa79))
* lasso-herdr-update also reads herdr-core's changelog and API docs, and reports what lasso could simplify or improve without changing it ([71efcf1](https://github.com/robertbenjamin/lasso/commit/71efcf19c27c1b497c3ec388e3ddcc57e9b110c6))
* lasso-herdr-update reads the source diff of Herdr and herdr-core: every commit, the typed mod API, hc's schema and the code ([a8e7377](https://github.com/robertbenjamin/lasso/commit/a8e7377c5e4c6b761b0319677a03764d638237b9))
* the Context panel is flat, a part of the sheet like Herdr's Files and Changes ([65b7c13](https://github.com/robertbenjamin/lasso/commit/65b7c139620ef52ef4ab80fc020b639e26f76d3e))
* the Spaces and Agents lists sit on Herdr's sheet-side mod, as one mod ([75f7f81](https://github.com/robertbenjamin/lasso/commit/75f7f81558dbe00c635480e5869aed6e528767c9))


### Bug Fixes

* a new agent's tab shows Auto until its first prompt is read, not Other, and the prompt is read within a second ([bea0e78](https://github.com/robertbenjamin/lasso/commit/bea0e78fb21c77d99de65c94cfabdf05be53fd7b))
* every PR lives in one store, task.pr, with one poll and one full read ([41eb4c0](https://github.com/robertbenjamin/lasso/commit/41eb4c0844953919c276bae5a37a6af76a0d1de2))
* every tour card in the lead's pane sits below the agent's text, or over the faded Context panel in a short window ([0a8232d](https://github.com/robertbenjamin/lasso/commit/0a8232d5a62fe5875920ba1b8f63cd6833367752))
* herdr-agents.md keeps only runtime rules for agents, names herdr-open-work --pr, and wraps at 100 columns ([0e3f1bc](https://github.com/robertbenjamin/lasso/commit/0e3f1bc6664abffd8e15f54adaac06d69d68f3eb))
* herdr-child takes its per-parent lock and reads sibling panes only for --inline, so children in their own tabs start in parallel ([2931a93](https://github.com/robertbenjamin/lasso/commit/2931a93e2d85ef97a5792621bd470200f21c6d84))
* hovering an agent's row redraws the list only when its title fades ([2591b02](https://github.com/robertbenjamin/lasso/commit/2591b020d14f08c5beaf32e8bc11dd2c316574d9))
* lasso-herdr-update is half as long with the same steps, and the behind-Herdr toast drops its stale terminal button ([40fc772](https://github.com/robertbenjamin/lasso/commit/40fc772877ac8375589ce1faa8f7f58330d6168e))
* lasso-herdr-update keeps its report-only rule as its own line ([2fa595a](https://github.com/robertbenjamin/lasso/commit/2fa595a79403a8245cc8b2796f201ca2debda5de))
* session data is written only when it changed, and two unused keys leave the saved state ([0798c0c](https://github.com/robertbenjamin/lasso/commit/0798c0c1263a2e7a35a2b22634c8333a99b86438))
* the Agents list reads the PR store once per redraw ([4b82887](https://github.com/robertbenjamin/lasso/commit/4b82887d9ebb72254e850e89a649702f1d463b43))
* the Agents list's code is one file per job ([4dd9fe1](https://github.com/robertbenjamin/lasso/commit/4dd9fe1be4c9e8a92b8c1e147d83dfd293cdf306))
* the behind-Herdr toast moves from the usage footer to lasso-data, next to the other lasso update toast ([97fd91b](https://github.com/robertbenjamin/lasso/commit/97fd91b07f52cdd69bc8b43d72189f244765e2ab))
* the Context panel keeps its title row ([f8520d2](https://github.com/robertbenjamin/lasso/commit/f8520d23af6018395d40c01fb216c119120ef2d5))
* the Context panel's Linear and GitHub titles fade into the card's hover color, so hovering shows no dark block at their end ([d75fbc5](https://github.com/robertbenjamin/lasso/commit/d75fbc5cea7b183944f67165323c34d786060747))
* the Herdr clones follow Herdr 0.1.19, which changed none of their stock code ([878c092](https://github.com/robertbenjamin/lasso/commit/878c092be450bdf18cdbb93a21c729b89b7b0385))
* the Herdr clones follow Herdr 0.1.20, which changed none of their stock code ([99e47fc](https://github.com/robertbenjamin/lasso/commit/99e47fc63aba8cccc4f7801f43810e0bb78da06b))
* the Herdr clones follow Herdr 0.1.21, no stock mod changes ([372cfa3](https://github.com/robertbenjamin/lasso/commit/372cfa34fe25326ba43c0215d7d003ee5a63cbe8))
* the Inbox dates each thread by when its agents last changed status in Herdr's core, so a Herdr restart no longer resets every row's age ([2a88432](https://github.com/robertbenjamin/lasso/commit/2a8843273476e8d5b2d547644460c0dcc44990ee))
* the tab icon's working arc lives in lasso.js, and the tour's layout names say what they measure ([c2ebec1](https://github.com/robertbenjamin/lasso/commit/c2ebec1d04ef7bc1bb1687bece3a1e6db7b54368))
* the tour's Agents can bring in help card sits below the parent's answer, so it no longer covers the prompt the tour types ([ed8913e](https://github.com/robertbenjamin/lasso/commit/ed8913e24a287a3675dd7b2eaee0b1ebb2ad3a96))
* the Work row and the Work inbox are gone ([9a1336d](https://github.com/robertbenjamin/lasso/commit/9a1336dfa8e009b9311e6fe655d3633c7a171aff))
* the worktree cleaner also takes a merged worktree that is behind its PR, and lasso branches left with no worktree ([7520d19](https://github.com/robertbenjamin/lasso/commit/7520d196f6c206451f1ac280e06e5a77ff44fb11))
* the worktree cleaner reads as its three steps, with one rule for what deleting loses ([e6becfc](https://github.com/robertbenjamin/lasso/commit/e6becfc46ae5ed993aaaf1679d10ebdb5f76c47a))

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
