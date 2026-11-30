// Shared state the sidebar writes (mods/lasso-data writes task.*):
//   sidebar.kind    { [tabId]: "ship" | "review" | "loop" | "side" }  kinds you set (they win over auto)
//   sidebar.short   { [tabId]: short title }  for the tab bar and pane headers (lasso.js)
//   sidebar.child   { [address]: label }  each child agent's name, for its pane header (lasso.js)
//   sidebar.labels  { [address]: label }  each row's name, so the Inbox names a thread the same (lasso.js)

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
} from "./lib/shared.js";

const [LOOP, SHIP, REVIEW, SIDE] = KINDS;
// Titles start with a verb: "Review data#7420", not "Address review comments".
const REVIEWING = /^review\b/i;

const MINUTE = 60000,
  DAY = 24 * 60 * MINUTE;
// A run after this much quiet starts a new session. Two sessions in a day on the default
// branch make a tab recurring.
const SESSION_GAP = 45 * MINUTE;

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

// Only PRs in your PR list count, so each has its status.
const madePrs = (address, prs) => {
  const urls = (shared("task.sessionPrs") ?? {})[address]?.urls ?? [];
  return urls.map((url) => prs.find((p) => p.url === url)).filter(Boolean);
};
// Prefers an open PR.
const newest = (prs) => [...prs].reverse().find((p) => !p.merged) ?? prs.at(-1) ?? null;

const push = (map, key, value) => map.set(key, [...(map.get(key) ?? []), value]);

// Pass panes() when you have it: each read copies the whole list.
export function context(allPanes = panes()) {
  // A child agent has its own task, so its branch and PR never become the tab's.
  const kids = new Set(
    terminals()
      .filter((k) => k.parent)
      .map((k) => k.address),
  );
  const tabBranchPane = new Map(),
    kidBranchPanes = new Map(),
    tabAgents = new Map(),
    kidAgents = new Map();
  for (const pane of allPanes) {
    if (!pane.terminal) continue;
    const isKid = kids.has(pane.terminal),
      feature = isFeatureBranch(pane.branch);
    push(isKid ? kidAgents : tabAgents, pane.tab, pane.terminal);
    if (!pane.branch) continue;
    if (isKid) {
      if (feature) push(kidBranchPanes, pane.tab, pane);
      continue;
    }
    // A feature branch in any pane of the tab wins over the default branch.
    const current = tabBranchPane.get(pane.tab);
    if (!current || (feature && !isFeatureBranch(current.branch)))
      tabBranchPane.set(pane.tab, pane);
  }
  const { list: prs = [], reviews = [] } = shared("task.prs") ?? {};
  const prOfPane = (pane) => prForBranch(prs, pane?.branch, worktreeRepo(pane?.cwd));
  const manual = shared("sidebar.kind") ?? {};
  const runs = shared("task.runs") ?? {};
  const titles = shared("task.titles") ?? {};
  const now = Date.now();
  const info = new Map();
  for (const tab of spaces().flatMap((s) => s.tabs)) {
    const branchPane = tabBranchPane.get(tab.id);
    const branch = branchPane?.branch ?? null;
    const feature = isFeatureBranch(branch);
    const made = (tabAgents.get(tab.id) ?? []).flatMap((address) => madePrs(address, prs));
    const pr = prOfPane(branchPane) ?? newest(made);
    const kidPrs = [
      ...new Set([
        ...(kidBranchPanes.get(tab.id) ?? []).map(prOfPane),
        ...(kidAgents.get(tab.id) ?? []).flatMap((address) => madePrs(address, prs)),
      ]),
    ].filter((p) => p && p !== pr);

    const starts = runs[tab.id] ?? [];
    const sessionsToday = starts
      .filter((at, i) => i === 0 || at - starts[i - 1] >= SESSION_GAP)
      .filter((at) => now - at < DAY);
    const title = titles[tab.id];
    const hasTicket =
      (feature && TICKET.test(branch)) ||
      (tab.named && TICKET.test(tab.name)) ||
      Boolean(title?.ticket);
    // On the branch of a PR you are asked to review or reviewed (its ticket is not yours).
    const reviewing =
      Boolean(prForBranch(reviews, branch, worktreeRepo(branchPane?.cwd))) ||
      REVIEWING.test(title?.text ?? "") ||
      (tab.named && REVIEWING.test(tab.name));
    const auto = reviewing
      ? REVIEW
      : pr || kidPrs.length || hasTicket
        ? SHIP
        : !feature && sessionsToday.length >= 2
          ? LOOP
          : SIDE;
    const set = KINDS.find((k) => k.id === manual[tab.id]);

    info.set(tab.id, {
      branch,
      pr,
      kidPrs,
      lastRun: starts.at(-1) ?? null,
      kind: set ?? auto,
      manual: Boolean(set),
      summary: title?.text ?? null,
      summaryShort: title?.short ? words(title.short, 5) : null,
    });
  }
  return { info, prs };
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

export const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };

// Never the PR's title: the PR shows as a chip.
export function childLabel(address, pane, prs) {
  const branchPr = prForBranch(prs, pane?.branch, worktreeRepo(pane?.cwd));
  const title = (shared("task.titles") ?? {})[address]?.short;
  return { pr: branchPr ?? newest(madePrs(address, prs)), text: title || liveTitle(pane) };
}

// Looking at a done agent makes it idle. It stays under Done until you leave it, so it
// doesn't drop away under you.
export function holdDone(view, list) {
  const focused = list.find((a) => a.focused);
  const same = focused && focused.address === view.held?.address;
  if (!same || focused.status !== "idle")
    view.held = focused ? { address: focused.address, rank: RANK[focused.status] ?? 0 } : null;
}

export function heldRank(view, agent) {
  const sawDone =
    agent.address === view.held?.address && view.held.rank === RANK.done && agent.status === "idle";
  return sawDone ? RANK.done : (RANK[agent.status] ?? 0);
}
