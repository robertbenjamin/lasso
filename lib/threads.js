// A thread is a top-level agent with every agent under it. The Inbox (mods/tasks) shows one
// row per thread and mods/lasso-data briefs one thread at a time, so both build threads, and
// tell whether a brief is still fresh, with the rules in this file.
import { prForBranch, worktreeRepo } from "./git.js";

// Each thread as [{ agent, depth }], the root first, then its children in tree order. An
// agent whose parent is gone (or is no agent) is a root.
export function threadsOf(agents) {
  const live = new Set(agents.map((agent) => agent.address));
  const kids = new Map();
  const roots = [];
  for (const agent of agents) {
    if (!agent.parent || !live.has(agent.parent) || agent.parent === agent.address)
      roots.push(agent);
    else kids.set(agent.parent, [...(kids.get(agent.parent) ?? []), agent]);
  }
  const walk = (agent, depth) => [
    { agent, depth },
    ...(kids.get(agent.address) ?? []).flatMap((kid) => walk(kid, depth + 1)),
  ];
  return roots.map((root) => walk(root, 0));
}

// The PRs of a thread: on the branch of a member's pane, or made in a member's session.
export function threadPrs(members, paneOf, prs, sessionPrs = {}) {
  const found = new Map();
  for (const { agent } of members) {
    const pane = paneOf.get(agent.address);
    const made = (sessionPrs[agent.address]?.urls ?? []).map((url) =>
      prs.find((pr) => pr.url === url),
    );
    for (const pr of [prForBranch(prs, pane?.branch, worktreeRepo(pane?.cwd)), ...made])
      if (pr) found.set(pr.url, pr);
  }
  return [...found.values()];
}

// "done" is "idle" that nobody looked at yet: looking must not make a brief stale.
const SAME = { done: "idle", error: "blocked" };
export const settled = (status) => SAME[status] ?? status ?? "idle";

// What a brief was made from. A brief with another print than the thread has now is stale.
export const threadPrint = (members, prs) =>
  [
    ...members.map(
      ({ agent }) => `${agent.address}:${agent.created_ms}:${agent.turn}:${settled(agent.status)}`,
    ),
    ...prs.map((pr) => `${pr.url}:${pr.ci}:${pr.review}:${pr.draft}:${pr.merged}`).sort(),
  ].join("|");

// Why a thread needs you, most urgent first.
export const REASONS = ["blocked", "ci", "changes", "asks", "done", "ready"];

// `statuses`: each member's status. `brief`: the thread's brief, only when it is fresh.
// While a member works, only a blocked one needs you: the rest is still moving.
export function attention({ statuses, prs, brief }) {
  if (statuses.includes("blocked")) return "blocked";
  if (statuses.includes("working")) return null;
  const open = prs.filter((pr) => !pr.merged);
  if (open.some((pr) => pr.ci === "FAILURE" || pr.ci === "ERROR")) return "ci";
  if (open.some((pr) => pr.review === "CHANGES_REQUESTED")) return "changes";
  if (brief?.needsYou) return "asks";
  // Without a brief, an agent that finished unseen may have asked something.
  if (!brief && statuses.includes("done")) return "done";
  // A PR with no checks has no CI state.
  if (
    open.some((pr) => !pr.draft && pr.review === "APPROVED" && (pr.ci ?? "SUCCESS") === "SUCCESS")
  )
    return "ready";
  return null;
}

// "needs" (you), "working", "finished" (every PR merged) or "quiet".
export function sectionOf({ statuses, prs, reason }) {
  if (reason) return "needs";
  if (statuses.includes("working")) return "working";
  return prs.length && prs.every((pr) => pr.merged) ? "finished" : "quiet";
}

// The end of an agent's screen, without the blank rows under it. mods/lasso-data saves it for
// a blocked agent, and the Inbox reads the screen again and compares before it presses a key.
const SCREEN_END = 1500;
export const screenEnd = (text) => text.replace(/\s+$/, "").slice(-SCREEN_END);

// The numbered options of the dialog a blocked agent shows ("❯ 1. Yes", "  2. No"), as
// [{ key, label }]: pressing the number picks the option. [] when the screen ends in no
// dialog. Options that only open a text field are left out: those you answer in the agent.
const OPTION = /^[\s│]*(❯)?\s*(\d)\.\s+(\S.*?)\s*$/;
const NEEDS_TYPING = /^(type something|chat about this)/i;
export function screenOptions(text) {
  const found = text.split("\n").map((line) => OPTION.exec(line));
  const start = found.findLastIndex((match) => match?.[2] === "1");
  if (start < 0) return [];
  const options = [];
  let picked = false;
  for (const match of found.slice(start)) {
    if (!match) continue;
    if (Number(match[2]) !== options.length + 1) break;
    picked ||= Boolean(match[1]);
    options.push({ key: match[2], label: match[3].replace(/\s*\(esc\)$/, "") });
  }
  // A dialog has its cursor on one option. A plain numbered list in an answer has none.
  return picked ? options.filter((option) => !NEEDS_TYPING.test(option.label)) : [];
}
