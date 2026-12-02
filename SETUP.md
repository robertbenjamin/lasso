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
  it is copied ("done" is enough). Then **you** run `pbpaste | herdr-connect linear` yourself:
  it reads their clipboard, checks the key, saves it and never prints it. Never ask them to
  paste a key into the chat, and never `cat` a key file.
- **Ask before you install anything** with Homebrew or a download.

## 1. The basics

| Need                   | Check                         | When it fails                                                                                                                             |
| ---------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| macOS with Homebrew    | `brew --version`              | Send them to [brew.sh](https://brew.sh). It needs their password, so they run it themselves.                                              |
| Herdr 0.1.18 or later  | `herdr-app --version`         | Apple Silicon: `brew install --cask herdr-app`. Otherwise the installer in the [herdr-app README](https://github.com/herdrdev/herdr-app). |
| Herdr was started once | `test -d ~/.config/herdr-app` | Ask them to open Herdr once, then check again.                                                                                            |
| GitHub CLI, logged in  | `gh auth status`              | `brew install gh`, then they run `gh auth login` in a terminal (it opens the browser).                                                    |
| Claude Code, logged in | `claude auth status`          | They run `claude` and log in.                                                                                                             |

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

## 3. Connect Linear (optional)

**Optional.** lasso works without it, with a few features off. Run `herdr-connect`: it says
whether Linear is connected, and which features are off while it is not.

Linear adds tickets in the Context panel, ticket state in Inbox briefs, and a faster repo pick
in New work.

1. Ask once: "Connect Linear now? Optional, about a minute. Open its API key page?" On no, say
   they can run `herdr-connect` any time, and go to step 4. On yes, `open https://linear.app/settings/account/security`.
2. Tell them: "Under **Personal API keys**, click **New API key**, give it a name such as
   `lasso`, create it and copy it. Then just tell me **done**."
3. On "done", run `pbpaste | herdr-connect linear` yourself.

**Check:** `herdr-connect` shows `✓ Linear`.

## 4. Finish

Tell them to switch to Herdr: a two-minute tour opens by itself. (The installer started Herdr
and switched it to the lasso layout.) Then: press **⌘⇧N**,
paste a ticket, a PR link or a note, and an agent starts on it.

**Check:** `herdr-app status` shows `"errors": []`.

End with a short summary: what is connected (and which features are off, with `herdr-connect` to add them later), and
the safety net line again.
