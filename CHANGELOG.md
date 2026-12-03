# Changelog

## [0.3.0](https://github.com/robertbenjamin/lasso/compare/v0.2.0...v0.3.0) (2026-12-03)


### Features

* a calmer Slack card with code formatting, a shorter summary, and an unlink action ([2ef73d0](https://github.com/robertbenjamin/lasso/commit/2ef73d04a8cf0c95b96b37e681d5df71bd6b42b7))
* a Context link button links the matching link you copied at once, with no field ([7c79c51](https://github.com/robertbenjamin/lasso/commit/7c79c517ab9b36492e21f9c173b62df5ef4b0ed5))
* a new prompt in the Context panel's conversation opens in place of the one it pushes out, rises in and glows briefly ([cfcd04a](https://github.com/robertbenjamin/lasso/commit/cfcd04a534e540b621015f7497a1a0b79e11bac7))
* a new prompt slides the Context panel's timeline up as one piece, below the first prompt, on one 300 ms curve ([e19507e](https://github.com/robertbenjamin/lasso/commit/e19507efeb7ae53a344d08e519632e2a328021b8))
* connect one Slack thread to an agent's work by asking it, from New work or with Link Slack in the Context panel ([d88bdb0](https://github.com/robertbenjamin/lasso/commit/d88bdb0e025d90d5f7d37e4bb8b0faa0a0a82358))
* instant Slack link and unlink from the Context panel, and the card shows the thread's start and latest reply instead of a summary ([60a905d](https://github.com/robertbenjamin/lasso/commit/60a905da05ec841ecc8c36c642ff4ab332cca6e7))
* Linear and Slack are optional in setup, and the tour's Context panel shows a Slack thread too ([98498b2](https://github.com/robertbenjamin/lasso/commit/98498b222547c4222e26ce11fccf56c7c5285cbe))
* Linear and Slack are part of setup, and herdr-connect says which features don't work without them ([797802e](https://github.com/robertbenjamin/lasso/commit/797802e4137d0b744e5704c86aa607b2c5964fda))
* New work shows a Starting row at the top of Agents, and rows slide to their new place ([f1f8201](https://github.com/robertbenjamin/lasso/commit/f1f820194e43a248553c03b1f54f458fc9f95f56))
* one Linear reader for every agent's ticket, and the Context timeline breathes while the agent works ([afcbda4](https://github.com/robertbenjamin/lasso/commit/afcbda4b2a49661ceaf194941fddc8339cfb3196))
* one link system for each agent's Linear ticket, GitHub PR and Slack thread ([9c314b7](https://github.com/robertbenjamin/lasso/commit/9c314b7598cd718f8339e49d5ca7c69b8257d798))
* pin replaces the Recurring kind, and Side is called Other ([ae27625](https://github.com/robertbenjamin/lasso/commit/ae27625cd3e4c299d7f5a4efb23586bf23b24834))
* SETUP.md lets Claude install lasso, herdr-extras checks and saves the Linear key and Slack token, and a shorter README ([ec99ca4](https://github.com/robertbenjamin/lasso/commit/ec99ca4eee33ef6af01139241a1ae911cbf9863a))
* Slack reads go through your own Slack token and Slack's API, no Claude call ([ac1f383](https://github.com/robertbenjamin/lasso/commit/ac1f3830be3f9d931b8fc20500f4e4fe668c17c4))
* the Context panel links a ticket, PR or Slack thread from a button that opens a field to paste it in ([3c7895c](https://github.com/robertbenjamin/lasso/commit/3c7895c5ea9484acf9c1b3e1fbb8ccab18f3dcb6))
* the Context panel shows a linked Slack thread's channel name, read once per channel through Claude's Slack connector ([a011c2a](https://github.com/robertbenjamin/lasso/commit/a011c2a163ca61062dc2dc241657853877b152a5))
* the Context panel's conversation is a timeline, a hairline joining its dots ([f8582c5](https://github.com/robertbenjamin/lasso/commit/f8582c52ea18db6b88db030a56b1b60088132257))
* the Context panel's GitHub card says whose PR it is, and on someone else's PR shows your own review ([1a5f764](https://github.com/robertbenjamin/lasso/commit/1a5f7643ae9e16ae861a598c28c98170d3b34e83))
* the Context panel's Slack thread shows its channel and latest reply, and stays up to date ([35d6c7e](https://github.com/robertbenjamin/lasso/commit/35d6c7ea3ec72197e105395537296af1ae5d5c11))
* Undo lasso in the command palette quits Herdr, restores your setup from before lasso and opens Herdr again ([74d3f4a](https://github.com/robertbenjamin/lasso/commit/74d3f4acb1dc7b5ca15adae7c3ee0c1d2dea9804))


### Bug Fixes

* a folded group's agents fade out where they were, and the list's fades are quicker ([6820dd5](https://github.com/robertbenjamin/lasso/commit/6820dd5a414b77fbd523b50ae99b701cd05e631c))
* a fresh install skips old migrations, and update and uninstall clean up links to renamed scripts ([38ca7c3](https://github.com/robertbenjamin/lasso/commit/38ca7c37bc4efeca8e65563b9210bf5a4d7aee38))
* a PR named in the first prompt is not the Context panel's main link once the branch has its own PR ([56e40e5](https://github.com/robertbenjamin/lasso/commit/56e40e5f7145fd819117217c32e357a4384376ad))
* a Slack link is a plain link again, and Slack and Linear links open straight in their apps ([8f9ef82](https://github.com/robertbenjamin/lasso/commit/8f9ef82c9290a7e35659731e1400ec673dd1d243))
* Agents groups open and close 20% quicker ([fd3a421](https://github.com/robertbenjamin/lasso/commit/fd3a421fcf7e4e42ba2204e2240f4096bda19b40))
* Agents groups open and close like a drawer, and rows swap places a bit quicker with a soft spring ([5f00cb4](https://github.com/robertbenjamin/lasso/commit/5f00cb475a2653a72bd0453e288a74cbc14316b7))
* an opened group's agents slide out from under its header and fade in, instead of popping in ([9a851d9](https://github.com/robertbenjamin/lasso/commit/9a851d9e080c8462a5e2d7712933de916f0f36cd))
* an update never overwrites a mod of yours, a symlinked config folder gets a real backup, and running install again updates lasso instead of copying over your edits ([b3a8dd7](https://github.com/robertbenjamin/lasso/commit/b3a8dd78aabbb3eef02d5ed2a3389f28ac220d66))
* auto-update says when local commits stop it, and Undo lasso drops the symlinked-config restore ([e9455f8](https://github.com/robertbenjamin/lasso/commit/e9455f8783b1471b37a0907b28c0c4c1423252fd))
* every background Claude call goes through one script, lasso-ask ([135b9df](https://github.com/robertbenjamin/lasso/commit/135b9df65773e482bac6d8afdd80b2abba00e475))
* find repos next to workRoot, and open a missing repo's work in home instead of failing ([5bf43ba](https://github.com/robertbenjamin/lasso/commit/5bf43baebe8e5eb5680349f2ba5c7351a521c047))
* format the release skill's notes template ([f49d4e8](https://github.com/robertbenjamin/lasso/commit/f49d4e8e10668f4c04d8c5a7886ad30632d9632a))
* install and the setup guide show where your backup is and how to undo lasso ([1a3e37f](https://github.com/robertbenjamin/lasso/commit/1a3e37f9f87e5d7b9ef2c830d89299724ecf19ac))
* install keeps your own keys, settings, mods and scripts, adds only lasso's shortcuts, and offers to install Herdr ([5cf76fb](https://github.com/robertbenjamin/lasso/commit/5cf76fb8becdc842e5f6636a0843cd4a29e79636))
* lasso never touches your own mods, asks before replacing any file of yours, backs up all it replaces, and lasso-uninstall puts your setup back ([70a5a08](https://github.com/robertbenjamin/lasso/commit/70a5a08efb2edae30d12629aed2e4b82439526be))
* lasso updates itself within minutes after the Mac wakes, not an hour of awake time later ([2b49c92](https://github.com/robertbenjamin/lasso/commit/2b49c92415f3fe7f43e982440bff3232aa70f758))
* Link Slack is a quiet Slack icon in the Context header, like the sidebar's header actions ([c8b1d18](https://github.com/robertbenjamin/lasso/commit/c8b1d182ecb74bd843dd9b0aa30a31077b802e2a))
* link straight to the Slack connector on claude.ai ([c074ef1](https://github.com/robertbenjamin/lasso/commit/c074ef1d8d73e0960a41d92186fbcb6fa56daf0f))
* linking shows at once, Linear tickets show at once when you switch agents, and the link buttons show each logo ([06859ba](https://github.com/robertbenjamin/lasso/commit/06859ba1c717b75f91435f6bdfc7bc14648a1d9f))
* one Slack link pattern and one transcript grep for the Slack code, and clearer names ([ed92da0](https://github.com/robertbenjamin/lasso/commit/ed92da03410666c3e5f80e543a0787c2bf2e0d22))
* README puts setup first as one paste line, with the rest folded away ([0331357](https://github.com/robertbenjamin/lasso/commit/0331357e24aa026f417fc5eed177f62596a279af))
* release notes are a few headed sections and a short list, most important first, not a Features and Fixes split ([aae4b28](https://github.com/robertbenjamin/lasso/commit/aae4b28090086751159affb2db760642c466171d))
* remove the Slack token: Claude's Slack connector is the one way lasso reads Slack ([cb46683](https://github.com/robertbenjamin/lasso/commit/cb466830221352a28db87e95bc96abee8b772dc9))
* repoRoots in lasso.json lists the folders that hold your repos, apart from workRoot (home) ([a8f7fcb](https://github.com/robertbenjamin/lasso/commit/a8f7fcb70dfa2a3ff1835d793fbcabfb2bdb524d))
* rows in the Agents list swap places 10% quicker, with a little more bounce ([ad2e4dc](https://github.com/robertbenjamin/lasso/commit/ad2e4dcd4ca47303df2e530ed0474b112531ad0f))
* scrolling the Spaces list no longer snaps back to the active space while the pointer moves over rows ([176b9f0](https://github.com/robertbenjamin/lasso/commit/176b9f08d0a35bb9930433bddcf8ac501f750b0d))
* the Context cards keep one fixed label column, and the review row says its state and one extra, with the rest on hover ([36da65e](https://github.com/robertbenjamin/lasso/commit/36da65e258affd3dc4020c12c46ba2219e30745b))
* the Context cards' label column is as wide as its longest label ([dd88569](https://github.com/robertbenjamin/lasso/commit/dd88569538277b561913e471d8b972a1e7bb3967))
* the Context panel leaves out the branch card ([05b881f](https://github.com/robertbenjamin/lasso/commit/05b881f86ba9ef993dfad95a2092f19af1ee7fd9))
* the Context panel's GitHub card keeps one row each for review, checks, labels and stack, in the Linear card's shape ([38db26d](https://github.com/robertbenjamin/lasso/commit/38db26d5c943c109a856d59eadb30b16b2ad27da))
* the Context panel's Linear card is three calm rows: ID and state, the title on one line, the parent or project ([06765bb](https://github.com/robertbenjamin/lasso/commit/06765bbcba9ab6cc8fb66a725a517e1b57de6efc))
* the Context panel's link buttons and the field they open keep one height, so nothing jumps ([c49ecc3](https://github.com/robertbenjamin/lasso/commit/c49ecc3896830d4abab4802aee9d018f9d65e860))
* the Context panel's link field opens on a Herdr without clipboard reads, and the README says where Slack channel names come from ([f8eeee8](https://github.com/robertbenjamin/lasso/commit/f8eeee88e6a64975b443fd5adda5219ccb2d48c0))
* the Context panel's next step and PR card show at once on any agent ([19c1549](https://github.com/robertbenjamin/lasso/commit/19c15496fd45bb8b51473e77eb765f4f261d9d53))
* the Context panel's review row says what reviews a PR has instead of a bare "Review", and checks count cancelled ones ([f2c424e](https://github.com/robertbenjamin/lasso/commit/f2c424e66aa361d245b42df9595ce6de6e46d8e3))
* the Context panel's timeline rows glide to their places, so a prompt that replaces the latest no longer jumps ([b5b96b1](https://github.com/robertbenjamin/lasso/commit/b5b96b1439b9514afcf142613ac34815988f939d))
* the Context timeline's newest dot breathes again while the agent works, slower and shallower ([246818e](https://github.com/robertbenjamin/lasso/commit/246818e2a27922eec06de401962e52e2bcd0595d))
* the Context timeline's newest dot shows the working color while the agent works, in place of a pulse ([5f18567](https://github.com/robertbenjamin/lasso/commit/5f18567a9b00903a4d92702a2e80b2b4fa7a0e32))
* the release skill writes the release PR's notes and shows the draft first, and still releases only on a yes ([58e6d77](https://github.com/robertbenjamin/lasso/commit/58e6d7763fe9c90ed57daded114d76590b5dd6d1))
* the setup guide lists the pages first, opens each only when you say so, one at a time, and saves the key from your clipboard without you copying a command ([160fca1](https://github.com/robertbenjamin/lasso/commit/160fca14bcff5309513f95bf716d13925cb9a8fe))
* the Slack card keeps a message's lines and code, without quote marks, and no longer reflows between reads ([bb69f74](https://github.com/robertbenjamin/lasso/commit/bb69f74b71ddd636b28e9229514e5169788f746b))
* the Slack card leaves out Slack's markup, dividers, bare links and "Sent using" lines ([0c153de](https://github.com/robertbenjamin/lasso/commit/0c153de74802df870c6840d864888eb93602e368))
* the tour waits until you are in Herdr, and install starts Herdr and switches it to lasso ([5e62493](https://github.com/robertbenjamin/lasso/commit/5e62493c7fab73694e9b314342fd112b504a466e))
* the tour's New work dialog types about 20% faster ([d870ce6](https://github.com/robertbenjamin/lasso/commit/d870ce68872bdc86b12be3b4f4dc2ab4224a17b0))
* the tour's sample Context panel draws again, and its sparkle finds the agent row with Spaces folded ([26baaa0](https://github.com/robertbenjamin/lasso/commit/26baaa00c462e4e54748ddd8192b3b5d2c9984bc))
* the tour's sparkle finds sidebar rows and Context sections from their measured sizes, and the tour agent always shows sample data ([18f373b](https://github.com/robertbenjamin/lasso/commit/18f373b29a57500ac8e7cb0c00bd6131dc614654))
* the tour's sparkle lands on the right row at any zoom: measured heights are unzoomed before use ([c086e69](https://github.com/robertbenjamin/lasso/commit/c086e69d62b85712655fde609629382fc9bd3e30))
* the tour's sparkle points at the Context panel's GitHub and Slack sections again, after their new layout ([08d92ea](https://github.com/robertbenjamin/lasso/commit/08d92ea1ede40093491673f4c5fc50a6c81d41c3))
* the Work inbox's shortcut line keeps one line: the PR hint says open PR, with the PR's name on hover ([6813db4](https://github.com/robertbenjamin/lasso/commit/6813db4a9fa0fd94157e0a89ae33f143d6e08cfb))
* Undo lasso says up front that Herdr will quit and restart ([34c96fd](https://github.com/robertbenjamin/lasso/commit/34c96fd475f744751a4efb6c63e8958629cf1416))
* updates keep the panels you add to lasso's layout, and Herdr tells you when your own edit blocks an update ([3a25f3f](https://github.com/robertbenjamin/lasso/commit/3a25f3fc4f3d6d1cfae5e7cccc3319abb43b0cbb))
* with a repo's main space closed, Agents and the Inbox color its worktree agents like the Spaces list, one color for the repo ([49eec1a](https://github.com/robertbenjamin/lasso/commit/49eec1aab27f9e7a0bb4774a0caf2f8e6149a7e5))
* worktree cleanup keeps commits made after a merged PR, and Undo lasso restores through a symlinked config folder ([f64fa50](https://github.com/robertbenjamin/lasso/commit/f64fa50b886280137d449c44cc7b62c65417388c))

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
