// The Context panel: what the focused agent works on. main.js holds the state and decides when
// to read; sources.js reads; view.js draws; links.js has the pure rules.
import { View } from "gpui-kit";
import { terminals, focused, theme, shared, layout, props } from "herdr";
import { parse, deployFinal, parseThread, withLinked, mainLinks } from "./links.js";
import { readStart, readBranch, fetchPrs, linkSlack } from "./sources.js";
import { panel } from "./view.js";
import { demoView, sampleFor } from "./demo.js";
import {
  find,
  loadConf,
  TICKET,
  prsOnBranch,
  worktreeRepo,
  focusedTerminal,
  fetchIssues,
  readThread,
  readSlackThread,
  slackTs,
  savedSlackLinks,
  slackLinkOf,
} from "./lib/shared.js";

const MINUTE = 60000,
  MONTH = 30 * 86400000;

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

const transcriptOf = (agent) => (shared("task.transcripts") ?? {})[agent.address] ?? null;
const yourPrs = () => shared("task.prs")?.list ?? [];

export default class Context extends View {
  init(_props, cx) {
    const demo = props()?.demo;
    if (demo) {
      this.fixture = demoView(demo);
      return;
    }
    this.git = {}; // cwd -> { branch, line }
    this.issues = {}; // ABC-123 -> { data, at }
    this.prs = {}; // url -> { data, at, sig }
    // Saved, so /clear doesn't change the card. address -> { created, links }
    this.starts = load("starts", {});
    this.threads = load("threads", {}); // Slack url -> { at, sign, ...parseThread, where }
    this.slackLinks = {}; // slack-links.json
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
        this.slackLinks = await savedSlackLinks();
        const path = transcriptOf(agent);
        if (path) await this.start(agent, path);
        if (agent.cwd)
          this.git[agent.cwd] = (await readBranch(agent.cwd)) ?? { branch: "", line: "" };
        // Show the branch and PR chips now; the ticket and the checks come after.
        this.ver++;
        cx.notify();
        await this.linear(agent);
        await this.github(agent);
        if (path) await this.slack(agent, path, cx);
      } finally {
        this.busy = false;
        this.ver++;
        cx.notify();
        if (this.agent !== agent) this.refresh(cx);
      }
    });
  }

  // Addresses are reused, so created_ms tells agents apart.
  async start(agent, path) {
    if (this.starts[agent.address]?.created === agent.created_ms) return;
    const links = await readStart(path);
    if (!links) return;
    this.starts[agent.address] = { created: agent.created_ms, links };
    const live = new Set(terminals().map((terminal) => terminal.address));
    for (const [address, start] of Object.entries(this.starts))
      if (!live.has(address) && Date.now() - (start.created ?? 0) > MONTH)
        delete this.starts[address];
    localStorage.setItem("starts", JSON.stringify(this.starts));
  }

  // The agent's Slack link (herdr-slack-link), false when it unlinked Slack, or null.
  linkedOf(agent) {
    const saved = slackLinkOf(this.slackLinks, agent);
    if (!saved) return null;
    const link = saved.url && parse(saved.url);
    return link ? { ...link, message: saved.message } : false;
  }

  // Link Slack and unlink: saved at once, then shown at once.
  linkSlack(cx, unlink = false) {
    const agent = this.agent;
    if (!agent) return;
    cx.spawn(async (cx) => {
      if (!(await linkSlack(agent, unlink))) return;
      this.slackLinks = await savedSlackLinks();
      this.ver++;
      cx.notify();
      const path = transcriptOf(agent);
      await this.slack(agent, path, cx);
    });
  }

  // The card's Slack threads and messages: as lasso-data last read them (task.slackThreads),
  // else as the agent read them, else read here once, so one just linked shows in seconds.
  async slack(agent, path, cx) {
    const fresh = shared("task.slackThreads") ?? {};
    for (const link of this.model(agent).card.filter((link) => link.kind === "slack")) {
      const kept = this.threads[link.url];
      let read = fresh[link.url];
      if (!read && !kept) {
        const text = path ? await readThread(path, slackTs(link.url)) : null;
        read = text ? { text } : await readSlackThread(link.url);
      }
      // A failed read is kept empty: lasso-data's next read fills it, not a read every 15 s.
      const thread = read?.text
        ? { ...parseThread(read.text), where: read.where ?? kept?.where ?? null }
        : (kept ?? {});
      const sign = JSON.stringify(thread);
      if (kept?.sign === sign) continue;
      this.threads[link.url] = { ...thread, sign, at: Date.now() };
      this.ver++;
      cx.notify();
      for (const [url, saved] of Object.entries(this.threads))
        if (Date.now() - saved.at > MONTH) delete this.threads[url];
      localStorage.setItem("threads", JSON.stringify(this.threads));
    }
  }

  async linear(agent) {
    const { ticket, card, more } = this.model(agent);
    const issueKeys = [...card, ...more]
      .filter((link) => link.kind === "issue")
      .map((link) => link.key);
    const ids = [...new Set([ticket, ...issueKeys])].filter(
      (id) => id && (!this.issues[id] || Date.now() - this.issues[id].at > MINUTE),
    );
    if (!ids.length) return;
    const got = await fetchIssues(ids);
    if (got)
      ids.forEach((id, i) => {
        this.issues[id] = { data: got[i], at: Date.now() };
      });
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
    const links = this.model(agent).card.filter((link) => link.kind === "pr" && due(link));
    if (!links.length) return;
    const got = await fetchPrs(links);
    links.forEach((link, i) => {
      this.prs[link.url] = { at: Date.now(), sig: signature(link), data: got[i] };
    });
  }

  // The card: the task's main link (the first one in its first prompt that mainLinks allows),
  // its ticket and the branch's PRs. More: the first prompt's other links.
  model(agent) {
    const card = new Map();
    // A bare ID that Linear doesn't know ("UTF-8", "SHA-256") is no ticket.
    const unknown = (link) =>
      link.kind === "issue" && !link.url && this.issues[link.key] && !this.issues[link.key].data;
    const add = (link, start = false) => {
      if (link && !card.has(link.key) && !unknown(link)) card.set(link.key, { ...link, start });
    };
    const saved = this.starts[agent.address],
      linked = this.linkedOf(agent);
    const starts = withLinked(saved?.created === agent.created_ms ? saved.links : [], linked);
    const branch = this.git[agent.cwd]?.branch ?? "";
    const branchPrs = prsOnBranch(yourPrs(), branch, worktreeRepo(agent.cwd)).map((pr) =>
      parse(pr.url),
    );
    add(
      mainLinks(starts, branchPrs).find((link) => !unknown(link)),
      true,
    );
    const ticket =
      starts.find((link) => link.kind === "issue" && !unknown(link))?.key ??
      (TICKET.test(branch) ? TICKET.exec(branch)[1].toUpperCase() : null);
    if (ticket) add({ kind: "issue", key: ticket, url: null });
    for (const pr of branchPrs) add(pr);
    add(linked);
    const more = starts.filter((link) => !card.has(link.key) && !unknown(link));
    return { ticket, card: [...card.values()], more };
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
        this.stale = true;
        this.sample = sampleFor(agent);
      }
    }
    if (this.sample) return panel(this.sample, theme());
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
    const vmKey = `${this.ver}|${shared("task.prs")?.at}|${this.agent?.address}|${recap?.at}|${latest?.at}`;
    if (vmKey !== this.vmKey) {
      this.vmKey = vmKey;
      const mine = new Map(yourPrs().map((pr) => [pr.url.toLowerCase(), pr]));
      this.vm = {
        ...(this.agent ? this.model(this.agent) : { ticket: null, card: [], more: [] }),
        mine,
        recap,
        latest,
        canLink: Boolean(this.agent && transcriptOf(this.agent)),
      };
    }
    const view = panel(this, theme());
    if (this.posing) {
      this.posing = false;
      cx.timer.after(30, (cx) => {
        this.posed.clear();
        cx.notify();
      });
    }
    return view;
  }
}
