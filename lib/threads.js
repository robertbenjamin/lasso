// A thread is a top-level agent with every agent under it. The Inbox (mods/inbox) shows one
// row per thread and mods/lasso-data briefs one thread at a time, so both build threads, and
// tell whether a brief is still fresh, with the rules in this file.
import { linksOf } from "./links.js";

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

// The PRs of a thread: each member's PR (lib/links.js) that is in `prs`, your PR list, so
// each has its status.
export function threadPrs(members, prs) {
  const found = members
    .map(({ agent }) => linksOf(agent).pr?.url.toLowerCase())
    .map((url) => url && prs.find((pr) => pr.url.toLowerCase() === url));
  return [...new Set(found.filter(Boolean))];
}

// Each PR with what mods/lasso-data found out about it (task.prDetails): its failed checks,
// its review threads that wait for an answer.
export const withDetails = (prs, details = {}) =>
  prs.map((pr) => (details[pr.url] ? { ...details[pr.url], ...pr } : pr));

// "done" is "idle" that nobody looked at yet: looking must not make a brief stale.
const SAME = { done: "idle", error: "blocked" };
export const settled = (status) => SAME[status] ?? status ?? "idle";

// What a brief was made from. A brief with another print than the thread has now is stale.
// `more`: what else it read that can change, as one string (the Slack threads' newest replies).
export const threadPrint = (members, prs, more = "") =>
  [
    ...members.map(
      ({ agent }) => `${agent.address}:${agent.created_ms}:${agent.turn}:${settled(agent.status)}`,
    ),
    // `updated`: a new review comment or push changes no other field here.
    ...prs
      .map(
        (pr) =>
          `${pr.url}:${pr.ci}:${pr.review}:${pr.draft}:${pr.merged}:${pr.updated}:${pr.conflict}`,
      )
      .sort(),
    more,
  ]
    .filter(Boolean)
    .join("|");
