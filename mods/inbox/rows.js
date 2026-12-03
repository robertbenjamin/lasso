// The Inbox's rows: every thread (a top-level agent and every agent under it) as the page
// shows it, with why it needs you and what you can answer. No drawing here: page.js draws.
//
// Shared state the Inbox writes (mods/lasso-data writes task.*):
//   inbox.dismissed   { [root address]: print and reason }  the cards you dismissed
//   inbox.answered    { [root address]: time }  when you last answered a thread from the page
//   inbox.shown       root address  the thread the card shows, so the sidebar selects its row
//   inbox.opened      { at, pane, terminal }  when the page opened, and from where (lib/board.js)
//   inbox.from        tab id  the tab the page opened from (lib/board.js)
//   inbox.refreshPrs  a time: mods/lasso-data fetches the PRs now (the refresh button)

import { spaces, panes, terminals, agents as agentInfos, shared } from "herdr";
import {
  leadPanes,
  repoAlias,
  threadsOf,
  threadPrs,
  threadPrint,
  withDetails,
  statusOf,
  title,
  liveTitle,
  prForBranch,
  worktreeRepo,
} from "./lib/shared.js";
import {
  attention,
  agentsTurn,
  sectionOf,
  REASONS,
  failing,
  conflicting,
  changesAsked,
  commented,
  mergeable,
} from "./rules.js";

// Calm, like the Context panel: a dot and a word say why, and only a blocked agent is loud.
const REASON = {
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
// { [root address]: print and reason }: a dismissed thread stays out of "Needs you" until it
// changes, or needs you for another reason (a brief that came later may find a question).
// Shared, so the sidebar's Work row counts the same threads as the page.
export const DISMISSED = "inbox.dismissed";
// When you last answered each thread from the page, so it leaves "Needs you" at once.
export const ANSWERED = "inbox.answered";

// Your open PRs that no pane and no thread works on.
const waitingPrs = (prs, allPanes, rows) => {
  const taken = new Set(
    [
      ...allPanes.map((pane) => prForBranch(prs, pane.branch, worktreeRepo(pane.cwd))),
      ...rows.flatMap((row) => row.prs),
    ].map((pr) => pr?.url),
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
  const sinceOf = new Map(agentInfos().map((a) => [a.address, a.since ?? 0]));
  const paneOf = new Map(allPanes.filter((p) => p.terminal).map((p) => [p.terminal, p]));
  const placeOf = new Map(
    allSpaces.flatMap((space) => space.tabs.map((tab) => [tab.id, { tab, space }])),
  );
  const leads = leadPanes(allPanes);
  const prs = withDetails(shared("task.prs")?.list ?? [], shared("task.prDetails") ?? {});
  const titles = shared("task.titles") ?? {};
  const briefs = shared("task.briefs") ?? {},
    screens = shared("task.screens") ?? {};
  const dismissed = shared(DISMISSED) ?? {},
    answered = shared(ANSWERED) ?? {},
    slackMarks = shared("task.threadSlack") ?? {},
    sidebarLabels = shared("sidebar.labels") ?? {};
  const now = Date.now();

  const rows = threadsOf(agents).map((thread) => {
    const root = thread[0].agent;
    const pane = paneOf.get(root.address);
    const { tab, space } = placeOf.get(pane?.tab) ?? {};
    const leadsTab = pane && leads.get(pane.tab)?.terminal === root.address;
    const members = thread.map(({ agent, depth }) => {
      const own = paneOf.get(agent.address);
      // The sidebar's own name for the thread, so you know which row you look at.
      const label =
        (depth === 0 && sidebarLabels[agent.address]) ||
        (depth === 0 && leadsTab
          ? title(tab, pane, { summary: titles[pane.tab]?.text, branch: pane.branch })
          : titles[agent.address]?.short || liveTitle(own ?? agent) || agent.name || agent.address);
      return { agent, depth, pane: own, status: statusOf(own, agent), label };
    });
    const ofThread = threadPrs(thread, prs);
    const print = threadPrint(thread, ofThread, slackMarks[root.address]);
    const saved = briefs[root.address]?.created === root.created_ms ? briefs[root.address] : null;
    const current = saved?.print === print ? saved : null;
    const brief = current && !current.failed ? current : null;
    const statuses = members.map((member) => member.status);
    const changed = Math.max(0, ...members.map((member) => sinceOf.get(member.agent.address) ?? 0));
    const found = attention({ statuses, prs: ofThread, brief });
    const mark = `${print}#${found}`;
    // After your answer the thread is the agent's until it has dealt with it; and a thread
    // that just came to rest waits for its brief (rules.js).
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
          restedAt: found === "blocked" ? 0 : changed,
          briefed: Boolean(current),
          now,
        });
    const reason = turn || (found !== "blocked" && dismissed[root.address] === mark) ? null : found;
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
      brief,
      briefFailed: Boolean(current?.failed),
      reason,
      canDismiss: Boolean(reason) && found !== "blocked",
      section: turn ? "working" : sectionOf({ statuses, prs: ofThread, reason, brief }),
      // The thread's dot. Working comes before done, so a thread under "Working" shows as
      // working even when one of its agents has finished.
      status: ["blocked", "working", "done"].find((s) => statuses.includes(s)) ?? "idle",
      changed: changed || root.created_ms || 0,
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
  return { rows, waiting: waitingPrs(prs, allPanes, rows), allSpaces };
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
