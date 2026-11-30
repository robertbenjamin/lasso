// Shared state this file writes:
//   task.briefs   { [root address]: { created, print, v, at, failed, status, ball, needsYou, sure, why, facts, choices, said, own } }
//     own: the agent wrote it itself, as the status block that ends its answer (lib/handoff.js)
//   task.screens  { [address]: { text, at } }  what each blocked agent's screen shows
//   task.threadSlack  { [root address]: mark }  the newest reply of each Slack thread a
//     thread links, for the print (slack.js)
// A brief of each thread (a top-level agent and the agents under it) for the Inbox: where it
// stands, whether it waits for you, and the replies you would most likely give. `print` is
// what the brief was made from: the Inbox hides a brief whose thread has another print now.

import { terminals, panes, shared, setShared, exec, hc } from "herdr";
import {
  bin,
  focusedTerminal,
  threadsOf,
  threadPrs,
  threadPrint,
  settled,
  screenEnd,
  withDetails,
  threadTickets,
  fetchIssues,
  ticketLine,
  parseHandoff,
} from "./lib/shared.js";
import { readSession, oneLine } from "./titles.js";
import { refreshPrDetails } from "./prdetails.js";
import { threadSlack, forgetGone } from "./slack.js";

const RETRY = 5 * 60000; // a failed brief waits this long
// Bump when the brief's fields or bin/lasso-brief change: every brief is made again once.
export const BRIEF_VERSION = 13;
// Who has the next step.
const BALLS = ["you", "agents", "others", "nobody"];
const SAID = 1200; // of the root agent's latest answer, kept for the Inbox to show
// How much of each text a brief reads, in characters.
const ASKED = 1200, // the prompt before the answer
  ANSWER = 8000, // the top agent's answer: whole, but for a very long one
  CHILD_ANSWER = 1500; // the end of a child's answer

const liveAgents = () => terminals().filter((t) => t.state === "live" && t.program?.agent);

// Haiku's answer as a brief, or null. `addresses`: the thread's agents that can take a
// message (not blocked). `prUrls`: the thread's PRs. A choice outside those is dropped.
export function parseBrief(answer, { addresses, prUrls }) {
  let raw;
  try {
    raw = JSON.parse(answer.slice(answer.indexOf("{"), answer.lastIndexOf("}") + 1));
  } catch {
    return null;
  }
  const text = (value, max) => (typeof value === "string" ? oneLine(value.trim(), max) : "");
  const status = text(raw?.status, 120).replace(/\.$/, "");
  if (!status) return null;
  const ball = BALLS.includes(raw.ball) ? raw.ball : null;
  if (!ball) return null;
  const needsYou = ball === "you";
  const choices = (Array.isArray(raw.choices) ? raw.choices : [])
    .map((choice) => ({
      label: text(choice?.label, 32),
      action: choice?.action,
      target: choice?.target,
      text: typeof choice?.text === "string" ? choice.text.trim().slice(0, 500) : "",
    }))
    .filter(({ label, action, target, text }) =>
      !label || !text
        ? false
        : action === "send"
          ? addresses.includes(target)
          : action === "open_pr" && prUrls.includes(text),
    )
    .map(({ target, ...choice }) => (choice.action === "send" ? { ...choice, target } : choice))
    .slice(0, 3);
  const facts = (Array.isArray(raw.facts) ? raw.facts : [])
    .map((fact) => text(fact, 110).replace(/\.$/, ""))
    .filter(Boolean)
    .slice(0, 3);
  return {
    status,
    ball,
    needsYou,
    // Haiku says when it cannot tell whether the person is needed: the Inbox then shows the
    // thread as a maybe, and does not claim it.
    sure: raw.sure !== false,
    facts: needsYou ? facts : [],
    why: ball === "nobody" ? "" : text(raw.why, 200).replace(/\.$/, ""),
    choices: needsYou ? choices : [],
  };
}

// The end of an answer: from the start of a paragraph or line when one is near the cut, else
// from the next whole word. No dots: the Inbox shows it as "the end of what it said".
export function answerEnd(text, max = SAID) {
  if (!text || text.length <= max) return text ?? "";
  const end = text.slice(-max);
  const para = end.indexOf("\n\n");
  const line = end.indexOf("\n");
  const word = end.indexOf(" ");
  const from =
    para >= 0 && para < max / 2 ? para + 2 : line >= 0 && line < max / 4 ? line + 1 : word + 1;
  return end.slice(from);
}

// The brief an agent wrote itself: the status block that ends its answer. Its options go back
// to it by number, in its own words. Null when the answer has no block.
const BALL = { decide: "you", input: "you", waiting: "others", done: "nobody" };
export function ownBrief(answer, address) {
  const handoff = parseHandoff(answer);
  if (!handoff) return null;
  const ball = BALL[handoff.kind];
  return {
    own: true,
    status: handoff.text,
    ball,
    needsYou: ball === "you",
    why: ball === "nobody" ? "" : handoff.text,
    facts: handoff.facts,
    choices: handoff.options.map((option, i) => ({
      label: option,
      action: "send",
      target: address,
      text: `Option ${i + 1}: ${option}`,
    })),
  };
}

// Whether a thread gets a new brief. Never while an agent in it works: its print changes
// again when the turn ends, and that brief would be stale at once.
export function briefDue(old, root, print, statuses, now) {
  if (statuses.includes("working")) return false;
  if (!old || old.created !== root.created_ms || old.print !== print) return true;
  if (old.v !== BRIEF_VERSION) return true;
  return Boolean(old.failed) && now - old.at >= RETRY;
}

// A long text for the brief: blank runs squeezed, and when it is too long its end kept, cut
// at a line when one is near.
function textFor(text, max) {
  const tidy = text
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (tidy.length <= max) return tidy;
  const end = tidy.slice(-max);
  const line = end.indexOf("\n");
  return line >= 0 && line < max / 4 ? end.slice(line + 1) : end;
}

// One agent as the brief reads it: the prompt it last got and its whole answer to it. The
// top agent's answer is what the person reads, so it goes in whole; a child's reports to its
// parent, so its end is enough.
function agentInput({ agent, depth }, session, screen) {
  const status = settled(agent.status);
  const head =
    `<agent address="${agent.address}" status="${status}"` +
    (depth ? ` parent="${agent.parent}"` : "") +
    (agent.name ? ` name="${oneLine(agent.name, 60)}"` : "") +
    ">";
  const lines = [];
  const asked = session?.prompts.at(-1);
  if (asked) lines.push(`<asked>\n${textFor(asked, ASKED)}\n</asked>`);
  const said = session?.answers.at(-1);
  if (said) lines.push(`<said>\n${textFor(said, depth ? CHILD_ANSWER : ANSWER)}\n</said>`);
  if (status === "blocked" && screen) lines.push(`<screen>\n${screen}\n</screen>`);
  return lines.length ? [head, ...lines, "</agent>"].join("\n") : null;
}

const prInput = (pr) =>
  `<pr url="${pr.url}" title="${oneLine(pr.title ?? "", 100).replaceAll('"', "'")}" state="${
    pr.merged ? "merged" : pr.draft ? "draft" : "open"
  }" ci="${pr.ci ?? "none"}" review="${pr.review ?? "none"}"` +
  (pr.failing?.length ? ` failed_checks="${pr.failing.slice(0, 6).join(", ")}"` : "") +
  (pr.unresolved
    ? ` open_review_comments="${pr.unresolved} by ${pr.by.join(", ") || "others"}"`
    : "") +
  (pr.conflict ? ` merge_conflict="yes"` : "") +
  "/>";

const ticketInput = (ticket) =>
  `<ticket id="${ticket.id}" title="${oneLine(ticket.title, 100).replaceAll('"', "'")}" state="${ticket.state}"` +
  (ticket.blockedBy.length ? ` blocked_by="${ticket.blockedBy.join(", ")}"` : "") +
  "/>";

// The thread's tickets from Linear, as they are now. [] without a key, a network or a ticket.
async function ticketsOf(members, paneOf, prs) {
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

// The brief before this one: Haiku keeps its answers unless the thread changed, so a thread
// does not move between sections from one brief to the next for no reason.
const previousInput = (old) =>
  old?.status && old.ball
    ? `<previous status="${old.status.replaceAll('"', "'")}" ball="${old.ball}" why="${(old.why ?? "").replaceAll('"', "'")}"/>`
    : null;

// Null when no agent of the thread has said or shown anything yet.
export function briefInput(members, sessions, screens, prs, old = null, tickets = [], slack = []) {
  const agents = members
    .map((member, i) => agentInput(member, sessions[i], screens[member.agent.address]?.text))
    .filter(Boolean);
  if (!agents.length) return null;
  return [
    "<thread>",
    ...agents,
    ...prs.map(prInput),
    ...tickets.map(ticketInput),
    ...slack.map((thread) => `<slack url="${thread.url}">\n${thread.text}\n</slack>`),
    previousInput(old),
    "</thread>",
  ]
    .filter(Boolean)
    .join("\n");
}

// Each blocked agent's screen: the Inbox shows what it asks, and checks it before a key press.
async function refreshScreens(agents) {
  const old = shared("task.screens") ?? {};
  const next = {};
  for (const agent of agents.filter((agent) => settled(agent.status) === "blocked")) {
    const result = await hc(["read", agent.address]).catch(() => null);
    const text = result?.code === 0 ? screenEnd(result.stdout) : null;
    const prev = old[agent.address];
    if (text) next[agent.address] = prev?.text === text ? prev : { text, at: Date.now() };
    else if (prev) next[agent.address] = prev;
  }
  if (JSON.stringify(next) !== JSON.stringify(old)) setShared("task.screens", next);
  return next;
}

// At most 4 calls per run, the thread you look at first. A thread that did not change costs
// nothing.
export async function refreshBriefs() {
  const agents = liveAgents();
  const screens = await refreshScreens(agents);
  const paths = shared("task.transcripts") ?? {};
  const { list = [] } = shared("task.prs") ?? {};
  const sessionPrs = shared("task.sessionPrs") ?? {};
  const paneOf = new Map(
    panes()
      .filter((pane) => pane.terminal)
      .map((pane) => [pane.terminal, pane]),
  );
  const focus = focusedTerminal()?.address;
  const inFocus = (members) => members.some(({ agent }) => agent.address === focus);
  const threads = threadsOf(agents).sort((a, b) => inFocus(b) - inFocus(a));
  const inThreads = threads.flatMap((members) => threadPrs(members, paneOf, list, sessionPrs));
  const prs = withDetails(list, await refreshPrDetails(inThreads).catch(() => ({})));

  const saved = shared("task.briefs") ?? {};
  const roots = new Set(threads.map((members) => members[0].agent.address));
  forgetGone(roots);
  const briefs = Object.fromEntries(Object.entries(saved).filter(([root]) => roots.has(root)));
  if (Object.keys(briefs).length !== Object.keys(saved).length) setShared("task.briefs", briefs);

  // Saved with each brief: the Inbox hides a brief whose print does not match these marks.
  const marks = { ...shared("task.threadSlack") };
  const saveMarks = () => {
    const next = Object.fromEntries(Object.entries(marks).filter(([root]) => roots.has(root)));
    if (JSON.stringify(next) !== JSON.stringify(shared("task.threadSlack") ?? {}))
      setShared("task.threadSlack", next);
  };
  const keepMark = (root, mark) => {
    if (mark) marks[root] = mark;
    else delete marks[root];
  };

  let budget = 4;
  for (const members of threads) {
    if (budget <= 0) break;
    const root = members[0].agent;
    const ofThread = threadPrs(members, paneOf, prs, sessionPrs);
    const statuses = members.map(({ agent }) => settled(agent.status));
    // A working thread gets no brief, so its Slack threads are not read either. The others get
    // only free reads here: the connector waits for a brief Haiku makes (below).
    let slack = statuses.includes("working")
      ? { threads: [], mark: marks[root.address] ?? "" }
      : await threadSlack(members, paths).catch(() => ({ threads: [], mark: "" }));
    keepMark(root.address, slack.mark);
    let print = threadPrint(members, ofThread, slack.mark);
    if (!briefDue(briefs[root.address], root, print, statuses, Date.now())) continue;
    const sessions = await Promise.all(
      members.map(({ agent }) =>
        paths[agent.address] ? readSession(paths[agent.address]).catch(() => null) : null,
      ),
    );
    const before = briefs[root.address];
    // The top agent's own status needs no model. A blocked agent in the thread does: its
    // dialog is not in anybody's answer.
    const own = statuses.includes("blocked")
      ? null
      : ownBrief(sessions[0]?.answers.at(-1), root.address);
    if (own) {
      briefs[root.address] = {
        ...own,
        said: answerEnd(sessions[0].answers.at(-1)),
        created: root.created_ms,
        print,
        v: BRIEF_VERSION,
        at: Date.now(),
      };
      setShared("task.briefs", { ...briefs });
      saveMarks();
      continue;
    }
    slack = await threadSlack(members, paths, { connector: true }).catch(() => slack);
    keepMark(root.address, slack.mark);
    print = threadPrint(members, ofThread, slack.mark);
    const input = briefInput(
      members,
      sessions,
      screens,
      ofThread,
      before?.created === root.created_ms ? before : null,
      await ticketsOf(members, paneOf, ofThread),
      slack.threads,
    );
    if (!input) continue;
    budget--;
    const result = await exec(bin("lasso-brief"), [input]).catch(() => null);
    const brief =
      result?.code === 0
        ? parseBrief(result.stdout, {
            addresses: members
              .filter((_, i) => statuses[i] !== "blocked")
              .map(({ agent }) => agent.address),
            prUrls: ofThread.map((pr) => pr.url),
          })
        : null;
    briefs[root.address] = {
      ...(brief ?? { failed: true }),
      said: answerEnd(sessions[0]?.answers.at(-1)),
      created: root.created_ms,
      print,
      v: BRIEF_VERSION,
      at: Date.now(),
    };
    setShared("task.briefs", { ...briefs });
    saveMarks();
  }
  saveMarks();
}
