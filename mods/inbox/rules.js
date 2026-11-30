// The rules that say whether a thread needs you, and why, from its agents' statuses, its PRs and
// its brief. rows.js applies them to every thread.

// Why a thread needs you, most urgent first.
export const REASONS = [
  "blocked",
  "ci",
  "conflict",
  "changes",
  "comments",
  "asks",
  "done",
  "ready",
  "maybe",
];

// What an open PR waits on. The Inbox's rules and its words use the same checks.
export const failing = (pr) => pr.ci === "FAILURE" || pr.ci === "ERROR";
export const conflicting = (pr) => Boolean(pr.conflict);
export const changesAsked = (pr) => pr.review === "CHANGES_REQUESTED";
export const commented = (pr) => pr.unresolved > 0;
// A PR with no checks has no CI state.
export const mergeable = (pr) =>
  !pr.draft && pr.review === "APPROVED" && (pr.ci ?? "SUCCESS") === "SUCCESS";

// `statuses`: each member's status. `brief`: the thread's brief, only when it is fresh.
// While a member works, only a blocked one needs you: the rest is still moving.
export function attention({ statuses, prs, brief }) {
  if (statuses.includes("blocked")) return "blocked";
  if (statuses.includes("working")) return null;
  const open = prs.filter((pr) => !pr.merged);
  if (open.some(failing)) return "ci";
  if (open.some(conflicting)) return "conflict";
  if (open.some(changesAsked)) return "changes";
  if (open.some(commented)) return "comments";
  if (brief?.needsYou && brief.sure !== false) return "asks";
  // Without a brief, an agent that finished unseen may have asked something.
  if (!brief && statuses.includes("done")) return "done";
  if (open.some(mergeable)) return "ready";
  // The brief could not tell whether you are needed, or the step is one you put off: last and quietly.
  return brief?.needsYou ? "maybe" : null;
}

// Whether a thread is the agent's to move, though it rests: it must not show under "Needs
// you" then.
//   answered  you answered it (`sentAt`) and nothing newer says it needs you again: no brief
//             made after your answer, and no blocked agent whose screen changed after it.
//             Held for ANSWER_HOLD at most, in case the answer never arrived.
//   settling  it came to rest moments ago (`restedAt`) and its brief is still being made.
const ANSWER_HOLD = 15 * 60000,
  SETTLE = 90000;
export function agentsTurn({ sentAt, briefAt, screenAt, restedAt, briefed, now }) {
  const answered =
    Boolean(sentAt) && now - sentAt < ANSWER_HOLD && !(briefAt > sentAt) && !(screenAt > sentAt);
  if (answered) return "answered";
  return !briefed && restedAt > 0 && now - restedAt < SETTLE ? "settling" : null;
}

// "needs" (you), "working", "waiting" (on a reviewer, CI, someone else), "done" or "quiet"
// (nothing known). A merged or an open PR says more than a brief does.
export function sectionOf({ statuses, prs, reason, brief }) {
  if (reason) return "needs";
  if (statuses.includes("working")) return "working";
  if (prs.length && prs.every((pr) => pr.merged)) return "done";
  if (brief?.ball === "others" || prs.some((pr) => !pr.merged && !pr.draft)) return "waiting";
  return brief?.ball === "nobody" ? "done" : "quiet";
}
