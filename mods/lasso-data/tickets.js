// The Linear tickets a thread is about, for its brief.

import { shared } from "herdr";
import { linksOf } from "./lib/shared.js";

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

// The thread's tickets as Linear has them (task.issues, issues.js). [] without a key or a ticket.
export function ticketsOf(members) {
  const byId = shared("task.issues")?.byId ?? {};
  return threadTickets(members)
    .map((id) => byId[id]?.data)
    .filter(Boolean)
    .map(ticketLine);
}
