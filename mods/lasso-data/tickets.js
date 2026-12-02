// The Linear tickets a thread is about, for its brief.

import { fetchIssues, linksOf } from "./lib/shared.js";

// The tickets a thread is about, at most three: its agents' (lib/links.js), the top one first.
const threadTickets = (members) =>
  [...new Set(members.map(({ agent }) => linksOf(agent).ticket?.link.key).filter(Boolean))].slice(
    0,
    3,
  );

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
export async function ticketsOf(members) {
  const ids = threadTickets(members);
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
