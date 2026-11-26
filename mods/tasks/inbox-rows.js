// The Inbox's rows: every thread (a top-level agent and every agent under it) as the page
// shows it, with why it needs you and what you can answer. No drawing here: inbox.js draws.
//
// Shared state this file's page writes (mods/lasso-data writes the rest):
//   task.dismissed  { [root address]: print and reason }  the cards you dismissed
//   task.inboxView  "list" | "one"  which of the page's two views shows
//   task.answered   { [root address]: time }  when you last answered a thread from the page

import { spaces, panes, terminals, shared } from "herdr";
import {
  leadPanes,
  repoAlias,
  threadsOf,
  threadPrs,
  threadPrint,
  withDetails,
  attention,
  agentsTurn,
  sectionOf,
  REASONS,
} from "./lib/shared.js";
import { context, statusOf, childLabel } from "./work.js";
import { title } from "./titles.js";

// Calm, like the Context panel: a dot and a word say why, and only a blocked agent is loud.
export const REASON = {
  blocked: { label: "Waits for you", color: "blocked" },
  ci: { label: "CI failed", color: "working" },
  conflict: { label: "Merge conflict", color: "working" },
  changes: { label: "Changes requested", color: "working" },
  comments: { label: "Review comments", color: "done" },
  asks: { label: "Asks you", color: "done" },
  done: { label: "Finished, not seen", color: "done" },
  ready: { label: "Ready to merge", color: "ansi2" },
  maybe: { label: "Might need you", color: "dim" },
};
export const SECTIONS = [
  { id: "needs", label: "Needs you" },
  { id: "working", label: "Working" },
  { id: "waiting", label: "Waiting on others" },
  { id: "done", label: "Done" },
  { id: "quiet", label: "Quiet" },
];
export const VIEW = "task.inboxView"; // "list" (the overview) or "one" (one thread at a time)
// { [root address]: print and reason }: a dismissed thread stays out of "Needs you" until it
// changes, or needs you for another reason (a brief that came later may find a question).
// Shared, so the sidebar's Work row counts the same threads as the page.
export const DISMISSED = "task.dismissed";
// When you last answered each thread from the page, so it leaves "Needs you" at once.
export const ANSWERED = "task.answered";

// Your open PRs that no tab and no thread works on.
const waitingPrs = (prs, infos) => {
  const taken = new Set(
    infos
      .flatMap((info) => [info.pr, ...(info.kidPrs ?? [])])
      .map((pr) => pr?.url)
      .filter(Boolean),
  );
  return prs.filter((pr) => !pr.merged && !taken.has(pr.url));
};

export const prName = (pr) => `${repoAlias(pr.repo)}#${pr.number}`;

// The rule's own words, for a reason no brief explains.
export function ruleText(reason, row) {
  const open = row.prs.filter((pr) => !pr.merged);
  if (reason === "blocked") {
    const waiting = row.members.filter((m) => m.status === "blocked");
    if (waiting.length === 1 && waiting[0].depth === 0)
      return "Waits for an answer or a permission";
    const names = waiting.map((m) => m.label).join(", ");
    return `${names} ${waiting.length > 1 ? "wait" : "waits"} for an answer or a permission`;
  }
  if (reason === "ci")
    return open
      .filter(failing)
      .map(
        (pr) =>
          `${prName(pr)}: ${pr.failing?.length ? pr.failing.slice(0, 4).join(", ") : "checks"} failed`,
      )
      .join(". ");
  if (reason === "conflict")
    return `${open.filter(conflicting).map(prName).join(", ")}: conflicts with its base branch`;
  if (reason === "comments")
    return open
      .filter(commented)
      .map(
        (pr) =>
          `${prName(pr)}: ${pr.unresolved} review ${pr.unresolved === 1 ? "comment waits" : "comments wait"} for an answer${pr.by?.length ? ` (${pr.by.join(", ")})` : ""}`,
      )
      .join(". ");
  if (reason === "changes")
    return `${open.filter(changesAsked).map(prName).join(", ")}: a reviewer asked for changes`;
  if (reason === "done") return "Finished while you were away";
  if (reason === "ready") return `${open.filter(mergeable).map(prName).join(", ")}: approved`;
  return "";
}
const failing = (pr) => pr.ci === "FAILURE" || pr.ci === "ERROR";
const changesAsked = (pr) => pr.review === "CHANGES_REQUESTED";
const conflicting = (pr) => Boolean(pr.conflict);
const commented = (pr) => pr.unresolved > 0;
const mergeable = (pr) => !pr.draft && pr.review === "APPROVED";

// Replies the rules know without a brief. They show like a brief's, with the text they send.
export function ruleChoices(reason, row) {
  const open = row.prs.filter((pr) => !pr.merged);
  const tell = (label, pr, text) => ({
    label,
    action: "send",
    target: row.root.address,
    text: `${text} ${pr.url}`,
  });
  if (reason === "ci" && open.some(failing))
    return [
      tell(
        "Tell it to fix CI",
        open.find(failing),
        "CI failed. Read the failing checks and fix them:",
      ),
    ];
  if (reason === "changes" && open.some(changesAsked))
    return [
      tell(
        "Tell it to address",
        open.find(changesAsked),
        "A reviewer asked for changes. Read the review comments and address them:",
      ),
    ];
  if (reason === "conflict" && open.some(conflicting))
    return [
      tell(
        "Tell it to rebase",
        open.find(conflicting),
        "This PR conflicts with its base branch. Rebase it and resolve the conflicts:",
      ),
    ];
  if (reason === "comments" && open.some(commented))
    return [
      tell(
        "Tell it to answer",
        open.find(commented),
        "Review comments wait for an answer. Read the open review threads, address them and reply:",
      ),
    ];
  return [];
}

// Every thread as the page shows it.
export function inboxRows() {
  const allPanes = panes(),
    allSpaces = spaces();
  const agents = terminals().filter((k) => k.state === "live" && k.program?.agent);
  const paneOf = new Map(allPanes.filter((p) => p.terminal).map((p) => [p.terminal, p]));
  const placeOf = new Map(
    allSpaces.flatMap((space) => space.tabs.map((tab) => [tab.id, { tab, space }])),
  );
  const leads = leadPanes(allPanes);
  const { info, prs: listed } = context(allPanes);
  const prs = withDetails(listed, shared("task.prDetails") ?? {});
  const sessionPrs = shared("task.sessionPrs") ?? {},
    briefs = shared("task.briefs") ?? {},
    screens = shared("task.screens") ?? {},
    recaps = shared("task.recaps") ?? {};
  const dismissed = shared(DISMISSED) ?? {},
    answered = shared(ANSWERED) ?? {},
    slackMarks = shared("task.threadSlack") ?? {};
  const now = Date.now();

  const rows = threadsOf(agents).map((thread) => {
    const root = thread[0].agent;
    const pane = paneOf.get(root.address);
    const { tab, space } = placeOf.get(pane?.tab) ?? {};
    const leadsTab = pane && leads.get(pane.tab)?.terminal === root.address;
    const tabInfo = leadsTab ? info.get(pane.tab) : null;
    const members = thread.map(({ agent, depth }) => {
      const own = paneOf.get(agent.address);
      const label =
        depth === 0 && leadsTab
          ? title(tab, pane, tabInfo)
          : childLabel(agent.address, own ?? agent, prs).text || agent.name || agent.address;
      return { agent, depth, pane: own, status: statusOf(own, agent), label };
    });
    const ofThread = threadPrs(thread, paneOf, prs, sessionPrs);
    const print = threadPrint(thread, ofThread, slackMarks[root.address]);
    const saved = briefs[root.address]?.created === root.created_ms ? briefs[root.address] : null;
    const current = saved?.print === print ? saved : null;
    const brief = current && !current.failed ? current : null;
    const statuses = members.map((member) => member.status);
    const found = attention({ statuses, prs: ofThread, brief });
    const mark = `${print}#${found}`;
    // After your answer the thread is the agent's until it has dealt with it; and a thread
    // that just came to rest waits for its brief (lib/threads.js).
    const turn = statuses.includes("working")
      ? null
      : agentsTurn({
          sentAt: answered[root.address] ?? 0,
          briefAt: current?.at ?? 0,
          screenAt: Math.max(
            0,
            ...members
              .filter((member) => member.status === "blocked")
              .map((member) => screens[member.agent.address]?.at ?? 0),
          ),
          restedAt: found === "blocked" ? 0 : (tab?.changed_at ?? 0),
          briefed: Boolean(current),
          now,
        });
    const reason = turn || (found !== "blocked" && dismissed[root.address] === mark) ? null : found;
    // Closing a tab ends every agent in it: only offered when they all belong to this thread.
    const inThread = new Set(thread.map(({ agent }) => agent.address));
    const ownsTab =
      Boolean(tab) &&
      allPanes.every((p) => p.tab !== tab.id || !p.program?.agent || inThread.has(p.terminal));
    const row = {
      key: root.address,
      root,
      pane,
      tab,
      space,
      members,
      prs: ofThread,
      print,
      mark,
      ownsTab,
      brief,
      briefFailed: Boolean(current?.failed),
      reason,
      canDismiss: Boolean(reason) && found !== "blocked",
      section: turn ? "working" : sectionOf({ statuses, prs: ofThread, reason, brief }),
      turn,
      // The thread's dot. Working comes before done, so a thread under "Working" shows as
      // working even when one of its agents has finished.
      status: ["blocked", "working", "done"].find((s) => statuses.includes(s)) ?? "idle",
      changed: tab?.changed_at ?? root.created_ms ?? 0,
      recap: recaps[root.address]?.summary ?? null,
      screens,
    };
    // A rule's own reply fits its reason exactly; a brief's replies are for what it found.
    const ruled = ruleChoices(reason, row);
    row.choices = ruled.length ? ruled : (brief?.choices ?? []);
    return row;
  });

  const urgency = (row) => REASONS.indexOf(row.reason);
  // Needs you: the most urgent reason first, then who waits longest. The rest: newest first.
  rows.sort((a, b) =>
    a.section === "needs" && b.section === "needs"
      ? urgency(a) - urgency(b) || a.changed - b.changed
      : (b.section === "needs") - (a.section === "needs") || b.changed - a.changed,
  );
  const tabInfos = [...info.values(), ...rows.map((row) => ({ kidPrs: row.prs }))];
  return { rows, waiting: waitingPrs(prs, tabInfos), allSpaces };
}

// The agent to open for a thread: the one that waits, else the one a reply goes to.
export const target = (row) =>
  row.members.find((m) => m.status === "blocked") ??
  row.members.find((m) => m.agent.address === row.choices.find((c) => c.target)?.target) ??
  row.members.find((m) => m.status === "done") ??
  row.members[0];

// Why a thread needs you, in words: the brief's when it knows what an agent asks, else the
// rule's. And the PR the reason is about.
export function reasonOf(row) {
  const open = row.prs.filter((pr) => !pr.merged);
  const about = {
    ci: failing,
    changes: changesAsked,
    conflict: conflicting,
    comments: commented,
    ready: mergeable,
  }[row.reason];
  const briefed = ["asks", "blocked", "maybe"].includes(row.reason) ? row.brief?.why : null;
  const why = briefed || (row.reason === "asks" ? row.brief.status : ruleText(row.reason, row));
  return {
    ...REASON[row.reason],
    why,
    status: row.brief?.status && row.brief.status !== why ? row.brief.status : null,
    pr: about ? open.find(about) : null,
  };
}

// For the sidebar's Work row and the page's bar: threads that need you, agents at work, and
// everything the page lists.
export function summary() {
  const { rows, waiting } = inboxRows();
  return {
    needs: rows.filter((row) => row.section === "needs").length,
    working: rows.filter((row) => row.section === "working").length,
    total: rows.length + waiting.length,
  };
}
