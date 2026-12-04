// lasso's data: the one place that fetches and writes the shared `task.*` state. Every other
// mod only reads it. Herdr runs mod code only inside a view, so this mod sits in an invisible
// block of the layout. Herdr calls render() on every change in the app, so render() reacts at
// once; the loops' timers are only the fallback for what changes outside the app (GitHub).
//
// Shared state: pr.js, sessions.js, titles.js, recaps.js, briefs.js, screens.js, links.js,
// issues.js, channels.js and slack.js list what they write.
// It reads:
//   inbox.refreshPrs  a time: fetch the PRs now (the Inbox's refresh button)

import { View, div } from "gpui-kit";
import {
  panes,
  spaces,
  terminals,
  shared,
  setShared,
  exec,
  checking,
  setBadge,
  run,
  window,
  notify,
  appHome,
} from "herdr";
import { bin, worktreeRepo, focusedTerminal, loadConf } from "./lib/shared.js";
import { pollPrs, refreshPr, refreshDue, linkedPrs, openLinked } from "./pr.js";
import { hearPrs, hearsAny } from "./prevents.js";
import { refreshSessionPrs } from "./sessions.js";
import { refreshLinks } from "./links.js";
import { refreshChannels, linkedChannels } from "./channels.js";
import { refreshIssues, linkedTickets } from "./issues.js";
import { refreshTitles } from "./titles.js";
import { refreshRecaps, refreshLatest } from "./recaps.js";
import { refreshBriefs } from "./briefs.js";
import { refreshScreens } from "./screens.js";
import { runJobs } from "./jobs.js";

const MINUTE = 60000;
const LATEST_EVERY = 5000; // a transcript read only filters lines: a few ms
const FIRST_PROMPT_TRIES = 10;
const SCREENS_EVERY = 10000; // one `hc read` per blocked agent

// No gh or claude calls while the window is hidden; the next tick catches up.
const shown = () => window()?.visible !== false;

const wake = {}; // job name → wakes that job's loop

// Sleeps `ms`, or less when render() wakes this job.
const nap = (cx, job, ms) =>
  Promise.race([cx.sleep(ms), new Promise((resolve) => (wake[job] = resolve))]);

// Herdr names a space after its folder, which for a worktree is the branch. Name it after
// its repo; the sidebar shows the branch after the name. A space you named keeps its name.
function nameWorktreeSpaces() {
  for (const space of spaces()) {
    const repo = worktreeRepo(space.folder);
    if (repo && !space.named && !space.machine) run("space.rename", { id: space.id, name: repo });
  }
}

function updateBadge(last) {
  const blocked = panes().filter((pane) => pane.status === "blocked").length;
  const text = blocked ? String(blocked) : null;
  if (text !== last) setBadge(text);
  return text;
}

function notifyStuck(reason) {
  notify({
    title: "lasso can't update",
    body: `${reason[0].toUpperCase()}${reason.slice(1)}. Click to see your changes.`,
    level: "warning",
    action: {
      name: "terminal.open",
      args: {
        argv: ["sh", "-c", `git -C "${appHome()}" status; exec "\${SHELL:-zsh}"`],
        place: "tab",
      },
    },
  });
}

async function notifyBehind() {
  if ((await loadConf()).maintainer !== true) return;
  const result = await exec(bin("herdr-mods-sync"), ["status", "--quiet"]).catch(() => null);
  if (result?.code !== 1 || !result.stdout.trim()) return;
  notify({
    title: "lasso mods are behind Herdr",
    body: `${result.stdout.trim()}\nAsk Claude in lasso to update lasso for Herdr.`,
    level: "warning",
  });
}

export default class LassoData extends View {
  init(_props, cx) {
    this.ready = !checking();
    // `herdr-app check` runs init for real: no gh, claude or worktree cleanup from a check.
    if (!this.ready) return;
    this.asked = shared("inbox.refreshPrs") ?? 0;
    this.working = new Set();
    // What task.pr replaced: gone from the saved state too.
    for (const key of ["task.prs", "task.prCards", "task.prDetails"])
      if (shared(key) != null) setShared(key, null);

    // Each job is a loop that awaits its run before it sleeps, so a slow run never overlaps
    // the next one.

    // PRs first: a tab with a PR uses its title, so it needs no title call.
    cx.spawn(async (cx) => {
      await pollPrs();
      for (;;) {
        if (shown()) {
          await refreshTitles().catch(() => null);
        }
        await nap(cx, "titles", MINUTE);
      }
    });

    cx.spawn(async (cx) => {
      for (;;) {
        if (shown()) await refreshRecaps().catch(() => null);
        await nap(cx, "recaps", MINUTE);
      }
    });

    cx.spawn(async (cx) => {
      for (;;) {
        if (shown()) await refreshBriefs().catch(() => null);
        await nap(cx, "briefs", MINUTE);
      }
    });

    // A blocked agent's dialog can change while it stays blocked: the Inbox shows its screen.
    cx.spawn(async (cx) => {
      for (;;) {
        if (shown() && (await refreshScreens().catch(() => false))) wake.briefs?.();
        await nap(cx, "screens", SCREENS_EVERY);
      }
    });

    // A prompt sent mid-turn starts nothing, so while an agent works this looks every few seconds.
    cx.spawn(async (cx) => {
      for (;;) {
        if (shown()) {
          await refreshLatest().catch(() => null);
        }
        const working = terminals().some((terminal) => terminal.status === "working");
        await nap(cx, "latest", working ? LATEST_EVERY : MINUTE);
      }
    });

    // Which PRs exist. Slower while GitHub tells us about the agents' PRs.
    cx.spawn(async (cx) => {
      for (;;) {
        await nap(cx, "prs", hearsAny() ? MINUTE : 15000);
        if (shown()) {
          await refreshPr(await pollPrs()).catch(() => null);
          await refreshLinks().catch(() => null);
        }
      }
    });

    // A new agent's transcript gets its first prompt a moment after the agent starts working:
    // until then this looks every second, FIRST_PROMPT_TRIES times (an agent may have no transcript).
    cx.spawn(async (cx) => {
      let waiting = "",
        tries = 0;
      for (;;) {
        let unread = "";
        if (shown()) {
          await refreshSessionPrs().catch(() => null);
          unread = await refreshLinks().catch(() => "");
        }
        tries = unread && unread === waiting ? tries + 1 : 0;
        waiting = unread;
        await nap(cx, "sessionPrs", unread && tries < FIRST_PROMPT_TRIES ? 1000 : MINUTE);
      }
    });

    // The agents' PRs in full: a PR just linked at once.
    cx.spawn(async (cx) => {
      for (;;) {
        if (shown()) {
          await refreshDue().catch(() => null);
          // A hidden window listens to nothing: what it missed is read when it shows again.
          hearPrs(
            cx,
            () => (shown() ? openLinked() : []),
            (url) => refreshPr([url]).catch(() => null),
          );
        }
        await nap(cx, "prData", 15000);
      }
    });

    // The agents' Linear tickets: a ticket just linked at once, the rest every half minute.
    cx.spawn(async (cx) => {
      for (;;) {
        if (shown()) await refreshIssues().catch(() => null);
        await nap(cx, "issues", 30000);
      }
    });

    // A Slack channel's name: once per channel, soon after it is linked.
    cx.spawn(async (cx) => {
      for (;;) {
        if (shown()) await refreshChannels().catch(() => null);
        await nap(cx, "channels", 10 * MINUTE);
      }
    });

    // New work: ⌘⇧N queues a job, this starts it within a quarter second.
    const running = new Set();
    cx.timer.every(250, (cx) => runJobs(running, cx));

    // Logs to ~/.herdr/worktree-gc.log.
    cx.spawn(async (cx) => {
      for (;;) {
        await cx.sleep(5 * MINUTE);
        await exec(bin("herdr-worktree-gc")).catch(() => null);
      }
    });

    // Auto update (bin/lasso-pull): when Herdr starts, then every hour. Exit 3: your edits
    // stop it, said once per reason, so lasso doesn't go stale without anyone knowing.
    // cx.sleep stops counting while the Mac sleeps: the hour is read from the wall clock.
    cx.spawn(async (cx) => {
      let said = null;
      for (;;) {
        const pulled = Date.now();
        const result = await exec(bin("lasso-pull")).catch(() => null);
        const stuck = result?.code === 3 ? result.stdout.trim() : null;
        if (stuck && stuck !== said) notifyStuck(stuck);
        said = stuck;
        while (Date.now() - pulled < 60 * MINUTE) await cx.sleep(5 * MINUTE);
      }
    });
    cx.spawn(notifyBehind);
  }

  render() {
    if (!this.ready) return div();
    nameWorktreeSpaces();
    // An agent that got blocked, or that you unblocked: its screen is stale, and then its
    // thread's brief (the screens loop wakes the briefs).
    const badge = updateBadge(this.badge);
    if (badge !== this.badge) wake.screens?.();
    this.badge = badge;

    const asked = shared("inbox.refreshPrs") ?? 0;
    if (asked !== this.asked) {
      this.asked = asked;
      wake.prs?.();
    }

    // An agent that stops working has finished a turn: it may have a title or a new PR.
    const working = new Set(
      terminals()
        .filter((terminal) => terminal.status === "working")
        .map((terminal) => terminal.address),
    );
    // One that starts working got a prompt: the Context panel shows it at once, and a new
    // agent's links.
    if ([...working].some((address) => !this.working.has(address))) {
      wake.latest?.();
      wake.sessionPrs?.();
    }
    if ([...this.working].some((address) => !working.has(address))) {
      wake.titles?.();
      wake.recaps?.();
      wake.briefs?.();
      wake.prs?.();
      wake.sessionPrs?.();
    }
    this.working = working;

    const channels = linkedChannels();
    if (channels !== this.channels) wake.channels?.();
    this.channels = channels;
    const prs = `${linkedPrs()
      .map((link) => link.url)
      .join(",")}|${shared("task.prPoll")?.at}`;
    if (prs !== this.prs) wake.prData?.();
    this.prs = prs;
    const tickets = linkedTickets().join(",");
    if (tickets !== this.tickets) wake.issues?.();
    this.tickets = tickets;

    // A newly focused agent may have a stale recap: it gets a new one now.
    const focus = focusedTerminal()?.address;
    if (focus !== this.focus) {
      this.focus = focus;
      wake.recaps?.();
    }

    // Back from hidden: what was skipped while hidden runs now, not on the next tick.
    const visible = shown();
    if (visible && this.visible === false) for (const job of Object.values(wake)) job?.();
    this.visible = visible;
    return div();
  }
}
