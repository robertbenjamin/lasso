// The Linear tickets a thread is about, for its brief.

import { shared } from "herdr";
import { fetchIssues } from "./lib/shared.js";

// The tickets a thread is about, at most three: on a member's branch, asked for in its first
// prompt (task.titles), or in the title of one of its PRs.
const IN_BRANCH = /(?:^|\/)([a-z]{2,6}-\d+)(?=-|$)/i;
const IN_TITLE = /\b([A-Z]{2,6}-\d+)\b/;
export function threadTickets(members, paneOf, prs, titles = {}) {
  const found = new Set();
  for (const { agent } of members) {
    const pane = paneOf.get(agent.address);
    const asked = (titles[pane?.tab] ?? titles[agent.address])?.ticket;
    for (const id of [IN_BRANCH.exec(pane?.branch ?? "")?.[1], asked])
      if (id) found.add(id.toUpperCase());
  }
  for (const pr of prs) {
    const id = IN_TITLE.exec(pr.title ?? "")?.[1];
    if (id) found.add(id);
  }
  return [...found].slice(0, 3);
}

// A ticket as a brief reads it: where it stands and what still blocks it. An open blocker is
// a ticket that "blocks" this one and is neither done nor cancelled.
export function ticketLine(issue) {
  const blockers = (issue.inverseRelations?.nodes ?? [])
    .filter((relation) => relation.type === "blocks" && relation.issue)
    .map((relation) => relation.issue)
    .filter((blocker) => !["completed", "canceled"].includes(blocker.state?.type));
  return {
    id: issue.identifier,
    title: issue.title ?? "",
    state: issue.state?.name ?? "",
    blockedBy: blockers.map(
      (blocker) => `${blocker.identifier} (${blocker.state?.name ?? "open"})`,
    ),
  };
}

// The thread's tickets from Linear, as they are now. [] without a key, a network or a ticket.
export async function ticketsOf(members, paneOf, prs) {
  const ids = threadTickets(members, paneOf, prs, shared("task.titles") ?? {});
  if (!ids.length) return [];
  // One request per ticket: Linear answers nothing at all when one id in a request is unknown,
  // and a word like "TECH-1" in a PR title is no ticket.
  const issues = await Promise.all(
    ids.map((id) =>
      fetchIssues([id])
        .then((found) => found?.[0] ?? null)
        .catch(() => null),
    ),
  );
  return issues.filter(Boolean).map(ticketLine);
}
