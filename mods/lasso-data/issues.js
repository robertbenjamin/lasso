// Shared state this file writes:
//   task.issues  { at, byId: { [ABC-123]: { data } } }  each Linear ticket the live agents
//                link or name in their first prompt, as Linear has it now. data null: Linear
//                doesn't know that ID ("SHA-256" in a prompt). `at`: the last change. It
//                changes only when a ticket does, so a read that finds nothing new redraws nothing.
// The Context panel and the Inbox's briefs read it, so every ticket is read in one place.

import { terminals, shared, setShared } from "herdr";
import { fetchIssues, focusedTerminal, linksOf, parse } from "./lib/shared.js";

const EVERY = 60000, // a ticket is read again after this long
  FOCUSED = 30000; // the ticket of the agent you look at, sooner
const readAt = new Map(); // ID → when it was last read

// The ticket IDs of the live agents: each one's ticket, then the others its first prompt names.
export function linkedTickets() {
  const detected = shared("task.links") ?? {};
  const ids = terminals()
    .filter((agent) => agent.state === "live" && agent.program?.agent)
    .flatMap((agent) => [
      linksOf(agent).ticket?.link.key,
      ...(detected[agent.address]?.start ?? [])
        .map((url) => parse(url))
        .map((link) => (link?.kind === "issue" ? link.key : null)),
    ]);
  return [...new Set(ids.filter(Boolean))];
}

export async function refreshIssues(now = Date.now()) {
  const byId = shared("task.issues")?.byId ?? {},
    ids = linkedTickets();
  const focus = focusedTerminal(),
    focused = focus ? linksOf(focus).ticket?.link.key : null;
  const due = ids.filter((id) => now - (readAt.get(id) ?? 0) >= (id === focused ? FOCUSED : EVERY));
  const got = due.length ? await fetchIssues(due) : [];
  if (!got) return; // no Linear key
  const next = Object.fromEntries(ids.filter((id) => byId[id]).map((id) => [id, byId[id]]));
  // A failed read (undefined) keeps what was read before.
  due.forEach((id, i) => {
    if (got[i] === undefined) return;
    readAt.set(id, now);
    next[id] = { data: got[i] };
  });
  if (JSON.stringify(next) !== JSON.stringify(byId))
    setShared("task.issues", { at: now, byId: next });
}
