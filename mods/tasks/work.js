// Shared state the sidebar writes (mods/lasso-data writes task.*):
//   sidebar.kind    { [tabId]: "ship" | "review" | "side" }  kinds you set (they win over auto)
//   sidebar.short   { [tabId]: short title }  for the tab bar and pane headers (lasso.js)
//   sidebar.child   { [address]: label }  each child agent's name, for its pane header (lasso.js)

import { panes, spaces, terminals, shared, setShared } from "herdr";
import {
  words,
  liveTitle,
  conf,
  repoAlias,
  TICKET,
  WORKTREE,
  isFeatureBranch,
  worktreeRepo,
  prForBranch,
  KINDS,
  AUTO,
  linksOf,
  issueUrl,
  unknownTicket,
  yourPrs,
  reviewPrs,
  ownerOf,
} from "./lib/shared.js";

const [SHIP, REVIEW, SIDE] = KINDS;
// A tab you named "Review the API", not "Address review comments".
const REVIEWING = /^review\b/i;

// Kinds you set were task.kind until lasso moved its UI state out of task.*: kept once.
// shortcut: carries them over on the first start, drop it a release later.
export function carryKinds() {
  const old = shared("task.kind");
  if (old && !shared("sidebar.kind")) setShared("sidebar.kind", old);
}

// Known limit: closed tabs' kinds and runs stay in shared.json. Prune them if they get big.
export function setKind(tab, kind) {
  if (!tab) return;
  const all = { ...shared("sidebar.kind") };
  if (KINDS.some((k) => k.id === kind)) all[tab] = kind;
  else delete all[tab];
  setShared("sidebar.kind", all);
}

export const kindOf = (tab, info) => info.get(tab) ?? { kind: SIDE, manual: false };

// A local agent whose first prompt lasso has not read yet (task.links): its work is not known.
// Another machine's agent has no transcript here, so it never counts.
export const unread = (agent, detected) =>
  !agent.address.includes("/") &&
  !(detected[agent.address]?.created === agent.created_ms && detected[agent.address].start);

// The guessed kind. Auto: not known yet, as its linked PR's owner (`loading`) or its first
// prompt (`waiting`) is not read.
export const autoKind = ({ reviewing, loading, shipping, waiting }) =>
  reviewing ? REVIEW : loading ? AUTO : shipping ? SHIP : waiting ? AUTO : SIDE;

// Who opened the PRs a tab's agents work on (ownerOf). Someone else's makes the tab a review, its
// ticket is not yours. None when the first prompt asks to build a ticket: it only mentions a PR.
export const prOwners = (links, title, store) =>
  title?.ticket ? [] : links.filter((own) => own.pr).map((own) => ownerOf(own.pr.url, store));

// An agent's PR (lib/links.js), from your PR list so it has its status.
const prOf = (agent, prs) => {
  const url = agent ? linksOf(agent).pr?.url.toLowerCase() : null;
  return (url && prs.find((p) => p.url.toLowerCase() === url)) || null;
};

// An agent's Linear ticket (lib/links.js) as { key, url, title }, or null.
export function ticketOf(agent, issues, detected) {
  const link = linksOf(agent, detected).ticket?.link;
  if (!link || unknownTicket(link, issues)) return null;
  return { key: link.key, url: issueUrl(link, issues), title: issues[link.key]?.data?.title };
}

const push = (map, key, value) => map.set(key, [...(map.get(key) ?? []), value]);

// Pass panes() when you have it: each read copies the whole list.
export function context(allPanes = panes()) {
  // A child agent has its own task, so its branch and PR never become the tab's.
  const all = terminals();
  const kids = new Set(all.filter((k) => k.parent).map((k) => k.address));
  const agentOf = new Map(all.filter((k) => k.program?.agent).map((k) => [k.address, k]));
  const tabBranchPane = new Map(),
    tabAgents = new Map(),
    kidAgents = new Map();
  for (const pane of allPanes) {
    if (!pane.terminal) continue;
    const isKid = kids.has(pane.terminal),
      feature = isFeatureBranch(pane.branch);
    push(isKid ? kidAgents : tabAgents, pane.tab, pane.terminal);
    if (!pane.branch || isKid) continue;
    // A feature branch in any pane of the tab wins over the default branch.
    const current = tabBranchPane.get(pane.tab);
    if (!current || (feature && !isFeatureBranch(current.branch)))
      tabBranchPane.set(pane.tab, pane);
  }
  const store = shared("task.pr");
  const prs = yourPrs(store),
    reviews = reviewPrs(store);
  const prOfPane = (pane) => prForBranch(prs, pane?.branch, worktreeRepo(pane?.cwd));
  const manual = shared("sidebar.kind") ?? {};
  const titles = shared("task.titles") ?? {};
  const detected = shared("task.links") ?? {};
  const info = new Map();
  for (const tab of spaces().flatMap((s) => s.tabs)) {
    const branchPane = tabBranchPane.get(tab.id);
    const branch = branchPane?.branch ?? null;
    const feature = isFeatureBranch(branch);
    // The tab's agents' links (lib/links.js). A tab with no agent: its branch's PR.
    const leads = (tabAgents.get(tab.id) ?? []).map((a) => agentOf.get(a)).filter(Boolean);
    const links = leads.map((agent) => linksOf(agent));
    const pr = leads.length
      ? (leads.map((agent) => prOf(agent, prs)).find(Boolean) ?? null)
      : prOfPane(branchPane);
    const kidPrs = [
      ...new Set((kidAgents.get(tab.id) ?? []).map((a) => prOf(agentOf.get(a), prs))),
    ].filter((p) => p && p !== pr);

    const title = titles[tab.id];
    const hasTicket =
      links.some((own) => own.ticket) ||
      (!leads.length && feature && TICKET.test(branch)) ||
      (tab.named && TICKET.test(tab.name));
    const owners = prOwners(links, title, store);
    const reviewing =
      Boolean(prForBranch(reviews, branch, worktreeRepo(branchPane?.cwd))) ||
      owners.includes("other") ||
      (!pr && tab.named && REVIEWING.test(tab.name));
    const auto = autoKind({
      reviewing,
      loading: owners.includes(null),
      shipping: Boolean(pr || kidPrs.length || hasTicket),
      waiting: leads.length > 0 && leads.every((agent) => unread(agent, detected)),
    });
    const set = KINDS.find((k) => k.id === manual[tab.id]);

    info.set(tab.id, {
      branch,
      pr,
      kidPrs,
      kind: set ?? auto,
      manual: Boolean(set),
      summary: title?.text ?? null,
      summaryShort: title?.short ? words(title.short, 5) : null,
    });
  }
  const issues = shared("task.issues")?.byId ?? {};
  const tickets = new Map(
    [...agentOf].map(([address, agent]) => [address, ticketOf(agent, issues, detected)]),
  );
  return { info, prs, tickets };
}

// A PR title without its type, ticket ID or ticketWord: "feat(ats)!: ABC-12 Remove X" -> "Remove X".
export function bare(prTitle) {
  const rest = prTitle
    .replace(/^\w+(\([^)]*\))?!?:\s*/, "")
    .replace(/^\[?[a-z]{2,6}-\d+\b\]?:?\s*/i, "");
  const word = conf().ticketWord;
  return word && rest.startsWith(`${word} `) ? rest.slice(word.length + 1) : rest;
}

// An unnamed worktree space is named after its folder (the branch): show its repo instead.
export const spaceLabel = (spaceName, cwd) => {
  const [, repo, folder] = cwd?.match(WORKTREE) ?? [];
  return repoAlias(folder === spaceName ? repo : spaceName);
};

// The sub-rows that no folded row above hides, each with its own sub-agents for its chevron.
export function openSubs(subs, folded) {
  const byAddress = new Map(subs.map((s) => [s.terminal.address, s.terminal]));
  const above = new Map(
    subs.map((s) => {
      const up = [];
      for (let p = byAddress.get(s.terminal.parent); p; p = byAddress.get(p.parent))
        up.push(p.address);
      return [s.terminal.address, up];
    }),
  );
  return subs
    .filter((s) => !above.get(s.terminal.address).some((a) => folded.has(a)))
    .map((s) => ({
      ...s,
      kids: subs.filter((d) => above.get(d.terminal.address).includes(s.terminal.address)),
    }));
}

export const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };

// Never the PR's title: the PR shows as a chip.
export function childLabel(agent, pane, prs) {
  const title = (shared("task.titles") ?? {})[agent.address]?.short;
  return { pr: prOf(agent, prs), text: title || liveTitle(pane) };
}

// Looking at a done agent makes it idle. It stays under Done until you leave it, so it
// doesn't drop away under you.
export function holdDone(view, list) {
  const focused = list.find((a) => a.focused);
  const same = focused && focused.address === view.held?.address;
  if (!same || focused.status !== "idle")
    view.held = focused ? { address: focused.address, status: focused.status } : null;
}

export function heldStatus(view, agent) {
  const sawDone =
    agent.address === view.held?.address && view.held.status === "done" && agent.status === "idle";
  return sawDone ? "done" : agent.status;
}
