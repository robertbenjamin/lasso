// A thread is a top-level agent with every agent under it. The Inbox (mods/inbox) shows one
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

// Each PR with what mods/lasso-data found out about it (task.prDetails): its failed checks,
// its review threads that wait for an answer, a merge conflict.
export const withDetails = (prs, details = {}) =>
  prs.map((pr) => (details[pr.url] ? { ...pr, ...details[pr.url] } : pr));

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
      .map((pr) => `${pr.url}:${pr.ci}:${pr.review}:${pr.draft}:${pr.merged}:${pr.updated}`)
      .sort(),
    more,
  ]
    .filter(Boolean)
    .join("|");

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

// The end of an agent's screen, without the blank rows under it. mods/lasso-data saves it for
// a blocked agent, and the Inbox reads the screen again and compares before it presses a key.
const SCREEN_END = 1500;
export const screenEnd = (text) => text.replace(/\s+$/, "").slice(-SCREEN_END);

// The dialog at the end of a blocked agent's screen, or null:
//   question  the lines above its options, back to the rule that opens the dialog
//   options   [{ label, note, keys }]: `keys` are the key presses that pick the option
// Two kinds of dialog. Numbered options ("❯ 1. Yes", "  2. No"): the number picks one, and
// the indented text under an option is its note. A plain list with a cursor ("❯ No, exit",
// "  Yes, I trust this folder"): the arrows move to the option, then Enter.
// Options that only open a text field are left out: those you answer in the agent.
const OPTION = /^[\s│]*([❯›])?\s*(\d)\.\s+(\S.*?)\s*$/;
const PLAIN = /^(\s*)([❯›])\s+(\S.*?)\s*$/;
const NEEDS_TYPING = /^(type something|chat about this)/i;
const RULE = /^[\s│]*[─━═-]{5,}\s*$/;
const QUESTION_LINES = 8;
const bare = (line) => line.replace(/^[\s│]+/, "").trimEnd();
// The lines above line `start`, back to the rule that opens the dialog, without their indent
// and without blank rows: what is asked, and what it is about (a command, a folder).
function questionAbove(lines, start) {
  const question = [];
  for (let i = start - 1; i >= 0 && question.length < QUESTION_LINES; i--) {
    if (RULE.test(lines[i])) break;
    if (bare(lines[i])) question.unshift(bare(lines[i]));
  }
  return question;
}

function numberedDialog(lines) {
  const found = lines.map((line) => OPTION.exec(line));
  const start = found.findLastIndex((match) => match?.[2] === "1");
  if (start < 0) return null;
  const options = [];
  let picked = false;
  for (let i = start; i < lines.length; i++) {
    const match = found[i];
    if (match) {
      if (Number(match[2]) !== options.length + 1) break;
      picked ||= Boolean(match[1]);
      options.push({ label: match[3].replace(/\s*\(esc\)$/, ""), note: "", keys: [match[2]] });
    } else if (RULE.test(lines[i]) || !/^\s{3,}\S/.test(lines[i])) {
      // A rule sets the typing options apart; anything not indented ends the list.
      if (!RULE.test(lines[i]) && bare(lines[i])) break;
    } else options.at(-1).note = `${options.at(-1).note} ${bare(lines[i])}`.trim();
  }
  // A dialog has its cursor on one option. A plain numbered list in an answer has none.
  if (!picked) return null;
  return {
    question: questionAbove(lines, start),
    options: options.filter((option) => !NEEDS_TYPING.test(option.label)),
  };
}

function plainDialog(lines) {
  const at = lines.findLastIndex((line) => PLAIN.test(line));
  // A numbered list is the other kind of dialog: when that one did not hold, this is none.
  if (at < 0 || /^\d\.\s/.test(PLAIN.exec(lines[at])[3])) return null;
  // The other options stand in the cursor line's text column, right above and below it.
  const column = PLAIN.exec(lines[at])[1].length + 2;
  const sibling = (line) =>
    line && line.length > column && !line.slice(0, column).trim() && /\S/.test(line[column])
      ? line.slice(column).trimEnd()
      : null;
  let first = at,
    last = at;
  while (sibling(lines[first - 1])) first--;
  while (sibling(lines[last + 1])) last++;
  if (first === last) return null;
  const options = [];
  for (let i = first; i <= last; i++) {
    const moves = i - at;
    options.push({
      label: i === at ? PLAIN.exec(lines[i])[3] : sibling(lines[i]),
      note: "",
      keys: [...Array(Math.abs(moves)).fill(moves > 0 ? "down" : "up"), "enter"],
    });
  }
  return { question: questionAbove(lines, first), options };
}

export function screenDialog(text) {
  const lines = text.split("\n");
  return numberedDialog(lines) ?? plainDialog(lines);
}

// A screen that is no dialog, as lines worth showing: no rules and no blank rows.
export const screenLines = (text, max) =>
  text
    .split("\n")
    .filter((line) => bare(line) && !RULE.test(line))
    .map(bare)
    .slice(-max);
