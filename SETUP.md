# Set up lasso (for an AI agent)

You are an AI agent setting up lasso for the person you work with. Go through the steps in
order. Each step has a check: run it, and move on only when it passes. Say in one line what you
are doing at each step, and keep the person's work safe.

**Rules:**

- **The person signs in and clicks Connect themselves.** Say exactly what to click. Never sign
  in, approve access or create a key for them, even with browser or computer use.
- **Open a page only when they say so.** Ask first, and wait for their yes. Then `open <url>`.
- **One thing at a time.** Finish one service, check it, then start the next.
- **Never see a key, and never make them copy a command.** They copy only the key and tell you
  it is copied ("done" is enough). Then **you** run `pbpaste | herdr-connect <name>` yourself:
  it reads their clipboard, checks the key, saves it and never prints it. Never ask them to
  paste a key into the chat, and never `cat` a key file.
- **Ask before you install anything** with Homebrew or a download.

## 1. The basics

| Need                         | Check                                                  | When it fails                                                                                                                             |
| ---------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| macOS with Homebrew          | `brew --version`                                       | Send them to [brew.sh](https://brew.sh). It needs their password, so they run it themselves.                                              |
| Herdr 0.1.18 or later        | `herdr-app --version`                                  | Apple Silicon: `brew install --cask herdr-app`. Otherwise the installer in the [herdr-app README](https://github.com/herdrdev/herdr-app). |
| Herdr was started once       | `test -d ~/.config/herdr-app`                          | Ask them to open Herdr once, then check again.                                                                                            |
| GitHub CLI, logged in        | `gh auth status`                                       | `brew install gh`, then they run `gh auth login` in a terminal (it opens the browser).                                                    |
| Claude Code, claude.ai login | `claude auth status` shows `"authMethod": "claude.ai"` | They run `claude` and log in with claude.ai. An API key works, but then the Slack connector does not load.                                |

## 2. Install

1. Ask which folder holds their repos. Suggest one that exists: `~/code`, `~/src`, `~/dev`,
   `~/Developer` or `~/Projects`.
2. Run:

   ```sh
   gh repo clone robertbenjamin/lasso /tmp/lasso && /tmp/lasso/install.sh --yes --work-root <folder>
   ```

   On a first install it backs up their whole Herdr setup first, and it is safe to run again. When it lists files of theirs
   it would replace, it stops: tell them which, and ask whether to rename them or to run
   `install.sh` in a terminal, which asks to replace them (into the backup). Pass on every line
   under **To do:** at its end.

3. Tell them the safety net in two lines, from the installer's **Undo any time** lines: where
   the backup is, and that **⌘⇧P → Undo lasso** in Herdr puts their setup from before lasso
   back. No such lines: lasso was installed before backups
   existed, so say there is no backup to go back to.

**Check:** `herdr-conf workRoot` prints the folder, and `command -v herdr-child` finds it.

## 3. Connect Linear and Slack (optional)

**Optional.** lasso works without them, with a few features off. Run `herdr-connect`: it says
what is connected, and which features are off while one is not.

1. Ask once, in one message: "Connect Linear and Slack now? Optional, about two minutes. They
   add: <the features of each one that is not connected>." List the pages you would open
   (Linear's API key page, claude.ai's Slack connector page). Open nothing yet.
2. On no: say they can run `herdr-connect` any time, and go to step 4.
3. On yes: go through them one at a time, as below. Ask before you open each page. When one
   can't be connected, say in one line which features stay off, then move on.

### Linear

Tickets in the Context panel, ticket state in Inbox briefs, and a faster repo pick in New work.

1. Ask: "Open Linear's API key page now?" On yes, `open https://linear.app/settings/account/security`.
2. Tell them: "Under **Personal API keys**, click **New API key**, give it a name such as
   `lasso`, create it and copy it. Then just tell me **done**."
3. On "done", run `pbpaste | herdr-connect linear` yourself.

**Check:** `herdr-connect` shows `✓ Linear`.

### Slack

The Slack threads a prompt links, in Inbox briefs and the Context panel. lasso reads a Slack thread only when a prompt links it. It
never searches Slack or reads a channel.

**Best: Claude's Slack connector.** A connector links an app to their Claude account, once, like
"Sign in with Slack". Claude Code then uses it too. It is on claude.ai Team and Enterprise plans.

1. Ask: "Open claude.ai's Slack connector page now?" On yes,
   `open 'https://claude.ai/new#customize/connectors?q=slack'`.
2. Tell them: "Find **Slack** and click **Connect**, then allow access in the Slack window.
   When the button says **Disconnect**, it worked."
3. No Slack in the list: their plan has no Slack connector, or their admin has not turned it on.
   An admin turns it on in **Organization settings → Connectors**, and a Slack admin may need to
   add the Claude app in Slack first. Offer the token below instead.

**Check:** `herdr-connect` shows `✓ Slack`. It reads `claude mcp list`, which takes a few seconds.

**Or: a Slack token.** Only when the connector is not possible. It needs a Slack app with a user
token that has `channels:history` (and `groups:history` for private channels), which many company
workspaces don't allow. They copy the token and say **done**, then you run
`pbpaste | herdr-connect slack`.

## 4. Finish

Tell them to switch to Herdr: a two-minute tour opens by itself. (The installer started Herdr
and switched it to the lasso layout.) Then: press **⌘⇧N**,
paste a ticket, a PR link or a note, and an agent starts on it.

**Check:** `herdr-app status` shows `"errors": []`.

End with a short summary: what is connected (and which features are off, with `herdr-connect` to add them later), and
the safety net line again.
