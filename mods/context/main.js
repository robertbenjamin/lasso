// The Context panel: what the focused agent works on. main.js holds the state and decides when
// to read; sources.js reads; view.js draws; links.js has the pure rules.
import { View } from "gpui-kit";
import { InputState } from "gpui-base";
import { terminals, focused, theme, shared, layout, props } from "herdr";
import { deployFinal } from "./links.js";
import { fetchPrs, setLink } from "./sources.js";
import { panel } from "./view.js";
import { demoView, sampleFor } from "./demo.js";
import {
  find,
  loadConf,
  focusedTerminal,
  fetchIssues,
  linksOf,
  parse,
  slotOf,
} from "./lib/shared.js";

const MINUTE = 60000;

const shown = () => {
  const root = layout(),
    panelNode = find(root, "panel");
  return Boolean(panelNode) && !panelNode.hidden && find(root, "panel-body")?.active === "context";
};

const load = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "") ?? fallback;
  } catch {
    return fallback;
  }
};

const PLACEHOLDER = {
  ticket: "Paste a Linear ticket link or ID",
  pr: "Paste a GitHub PR link",
  slack: "Paste a Slack thread link",
};

const yourPrs = () => shared("task.prs")?.list ?? [];

export default class Context extends View {
  init(_props, cx) {
    const demo = props()?.demo;
    if (demo) {
      this.fixture = demoView(demo);
      return;
    }
    // Kept across restarts, so a ticket shows at once. ABC-123 -> { data, at }
    this.issues = load("issues", {});
    this.prs = {}; // url -> { data, at, sig }
    // Adding a link: the slot whose field is open, and the field of each slot.
    this.adding = null;
    this.fields = Object.fromEntries(
      Object.entries(PLACEHOLDER).map(([slot, placeholder]) => [
        slot,
        this.field(InputState.new({ placeholder })),
      ]),
    );
    this.open = load("open", false);
    this.othersOpen = new Set();
    this.agent = null;
    this.ver = 0;
    cx.timer.every(15000, (cx) => this.refresh(cx));
  }

  // Reads only while the panel shows, unless `now` (it is just opening).
  refresh(cx, now = false) {
    const agent = this.agent;
    if (this.busy || !agent || (!now && !shown())) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        await loadConf();
        // Show what is known now; the ticket and the checks come after.
        this.ver++;
        cx.notify();
        await this.linear(agent);
        await this.github(agent);
      } finally {
        this.busy = false;
        this.ver++;
        cx.notify();
        if (this.agent !== agent) this.refresh(cx);
      }
    });
  }

  // Link what you copied in `slot`, or unlink it (`url` null): the label changes at once, and
  // the panel with it.
  // `pending` shows it until the agent's label says the same, and its ticket or PR is read at once.
  link(cx, slot, url) {
    const agent = this.agent;
    if (!agent) return;
    const pending = { address: agent.address, slot, url, before: agent.labels?.[`link.${slot}`] };
    this.pending = pending;
    this.ver++;
    cx.notify();
    cx.spawn(async (cx) => {
      if (await setLink(agent.address, slot, url)) pending.done = true;
      else if (this.pending === pending) this.pending = null;
      this.ver++;
      cx.notify();
      this.refresh(cx, true);
    });
  }

  // The agent as the panel shows it: with the link you just set, until its label has it.
  withPending(agent) {
    const pending = this.pending;
    if (pending?.address !== agent.address) return agent;
    const label = `link.${pending.slot}`;
    if (pending.done && agent.labels?.[label] !== pending.before) {
      this.pending = null;
      return agent;
    }
    return { ...agent, labels: { ...agent.labels, [label]: pending.url ?? "none" } };
  }

  // Enter links what the field holds, in whichever slot it goes in. Left empty, it closes.
  field(input) {
    input.on("submit", (_e, cx) => {
      const typed = input.value().trim();
      // A ticket ID typed in lowercase ("abc-12") is still one.
      const url = /^[a-z]{2,6}-\d+$/i.test(typed) ? typed.toUpperCase() : typed;
      if (!slotOf(url)) {
        this.linkError = "Not a link";
        return cx.notify();
      }
      this.link(cx, slotOf(url), url);
      this.closeField(cx);
    });
    input.on("change", (_e, cx) => {
      if (!this.linkError) return;
      this.linkError = null;
      cx.notify();
    });
    input.on("blur", (_e, cx) => {
      if (!input.value().trim()) this.closeField(cx);
    });
    return input;
  }

  // Opens the slot's field, with the link you copied in it when it is one for this slot.
  openField(cx, slot) {
    const input = this.fields[slot],
      copied = cx.read_from_clipboard()?.trim() ?? "";
    this.adding = slot;
    this.linkError = null;
    input.set_value(slotOf(copied) === slot ? copied : "");
    input.set_selected_range({ start: 0, end: input.value().length });
    input.focus();
    cx.notify();
  }

  closeField(cx) {
    if (!this.adding) return;
    this.fields[this.adding].set_value("");
    this.adding = null;
    this.linkError = null;
    cx.notify();
  }

  // Every agent's ticket, so another agent's shows at once when you go to it.
  async linear(agent) {
    const { ticket, more } = this.model(agent);
    const everyone = terminals()
      .filter((t) => t.program?.agent)
      .map((t) => linksOf(t).ticket?.link);
    const issueKeys = [ticket, ...more, ...everyone]
      .filter((link) => link?.kind === "issue")
      .map((link) => link.key);
    const ids = [...new Set(issueKeys)].filter(
      (id) => id && (!this.issues[id] || Date.now() - this.issues[id].at > MINUTE),
    );
    if (!ids.length) return;
    const got = await fetchIssues(ids);
    if (!got) return;
    // A failed read (undefined) keeps what was read before.
    ids.forEach((id, i) => {
      if (got[i] !== undefined) this.issues[id] = { data: got[i], at: Date.now() };
    });
    const week = Date.now() - 7 * 86400000;
    for (const [id, issue] of Object.entries(this.issues))
      if (issue.at < week) delete this.issues[id];
    localStorage.setItem("issues", JSON.stringify(this.issues));
  }

  async github(agent) {
    const mine = new Map(yourPrs().map((pr) => [pr.url.toLowerCase(), pr]));
    // The tasks mod refreshes your PRs often: a change there means this PR changed too.
    const signature = (link) => {
      const pr = mine.get(link.url.toLowerCase());
      return pr ? `${pr.updated}|${pr.ci}|${pr.review}|${pr.merged}|${pr.draft}` : null;
    };
    const due = (link) => {
      const cached = this.prs[link.url];
      if (!cached) return true;
      const age = Date.now() - cached.at,
        sig = signature(link);
      if (!cached.data) return age > MINUTE;
      if (sig && sig !== cached.sig) return true;
      if (cached.data.state === "MERGED") return !deployFinal(cached.data) && age > MINUTE;
      if (cached.data.state === "CLOSED") return false;
      const checksRun = ["PENDING", "EXPECTED"].includes(
        cached.data.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state,
      );
      return age > (checksRun ? MINUTE : sig ? 5 * MINUTE : 2 * MINUTE);
    };
    const { pr } = this.model(agent);
    const links = pr && due(pr) ? [pr] : [];
    if (!links.length) return;
    const got = await fetchPrs(links);
    links.forEach((link, i) => {
      this.prs[link.url] = { at: Date.now(), sig: signature(link), data: got[i] };
    });
  }

  // The agent's ticket, PR and Slack thread (lib/links.js), each a link with `linked` (set by
  // hand) or null. More: its first prompt's other links.
  model(agent) {
    // A bare ID that Linear doesn't know ("UTF-8", "SHA-256") is no ticket.
    const unknown = (link) =>
      link.kind === "issue" && !link.url && this.issues[link.key] && !this.issues[link.key].data;
    const links = linksOf(this.withPending(agent));
    const [ticket, pr, slack] = ["ticket", "pr", "slack"].map((slot) => {
      const found = links[slot];
      return found && !unknown(found.link) ? { ...found.link, linked: found.linked } : null;
    });
    const shown = new Set([ticket, pr, slack].filter(Boolean).map((link) => link.key));
    const saved = (shared("task.links") ?? {})[agent.address];
    const start = saved?.created === agent.created_ms ? (saved.start ?? []) : [];
    const more = start.map(parse).filter((link) => link && !shown.has(link.key) && !unknown(link));
    return { ticket, pr, slack, more };
  }

  // Render runs on every change in the app, so it looks up the agent only when the focus
  // changes, and builds the model only after a refresh or a new PR list.
  render(cx) {
    if (this.fixture) return panel(this.fixture, theme());
    const focus = focused(),
      focusKey = `${focus?.pane}|${focus?.terminal}|${focus?.agent}`;
    if (focusKey !== this.focusKey) {
      const agent = focusedTerminal();
      // A new terminal may not be listed yet: look again next render.
      this.focusKey = agent ? focusKey : null;
      if (agent && agent.address !== this.agent?.address) {
        this.agent = agent;
        this.adding = null;
        this.stale = true;
        this.sample = sampleFor(agent);
      }
    }
    if (this.sample) return panel(this.sample, theme());
    // Its labels as they are now: a link set by hand shows at once.
    if (this.agent)
      this.agent = terminals().find((t) => t.address === this.agent.address) ?? this.agent;
    const visible = shown();
    if (visible && (this.stale || !this.wasVisible)) {
      this.stale = false;
      this.refresh(cx, true);
    }
    this.wasVisible = visible;
    // This agent's entry in a shared map, unless it is from an earlier agent at its address.
    const ofAgent = (key) => {
      const saved = this.agent ? shared(key)?.[this.agent.address] : null;
      return saved?.created === this.agent?.created_ms ? saved : null;
    };
    const recap = ofAgent("task.recaps"),
      latest = ofAgent("task.latest");
    const linkKey = JSON.stringify([
      this.agent && this.withPending(this.agent).labels,
      (shared("task.links") ?? {})[this.agent?.address],
    ]);
    const vmKey = `${this.ver}|${shared("task.prs")?.at}|${this.agent?.address}|${recap?.at}|${latest?.at}|${linkKey}`;
    if (vmKey !== this.vmKey) {
      this.vmKey = vmKey;
      const mine = new Map(yourPrs().map((pr) => [pr.url.toLowerCase(), pr]));
      this.vm = {
        ...(this.agent
          ? this.model(this.agent)
          : { ticket: null, pr: null, slack: null, more: [] }),
        mine,
        recap,
        latest,
      };
    }
    const view = panel(this, theme());
    if (this.posing) {
      this.posing = false;
      cx.timer.after(30, (cx) => {
        this.posed.clear();
        cx.notify();
      });
      // The rows that left go once the move is done.
      if (this.leaving?.length || this.dimming)
        cx.timer.after(360, (cx) => {
          this.leaving = this.dimming = null;
          cx.notify();
        });
    }
    return view;
  }
}
