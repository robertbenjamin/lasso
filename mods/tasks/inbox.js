// The Inbox: the page behind the sidebar's Work row. One row per thread (a top-level agent
// and every agent under it), the ones that need you first. Rules say which thread needs you
// (lib/threads.js); a brief from mods/lasso-data says what it asks and which replies fit.
// A brief shows only while its thread is as it was when the brief was made.
// It is drawn with the Context panel's cards (lib/card.js): one look for both.
//
// Shared state this file writes (mods/lasso-data writes the rest):
//   task.dismissed  { [root address]: print and reason }  the cards you dismissed

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input, InputState } from "gpui-base";
import {
  spaces,
  panes,
  terminals,
  run,
  shared,
  setShared,
  focused,
  hc,
  notify,
  settings,
} from "herdr";
import { spacePill, statusMark, repoSpace } from "./look.js";
import {
  boardShown,
  leadPanes,
  repoAlias,
  threadsOf,
  threadPrs,
  threadPrint,
  attention,
  sectionOf,
  screenEnd,
  screenDialog,
  withDetails,
  REASONS,
  cardKit,
  section,
  openUrl,
  BREAK,
  AIR,
  SLOT,
  EDGE,
  GAP,
  PAD,
  SECTION,
  LINE,
  RADIUS,
  RADIUS_SM,
  TEXT,
  SMALL,
  CONTROL,
} from "./lib/shared.js";
import { context, duration, statusOf, childLabel, repoOf, bare, openKindMenu } from "./work.js";
import { title } from "./titles.js";
import { showBoard, prChip } from "./board.js";

// Calm, like the Context panel: a dot and a word say why, and only a blocked agent is loud.
const REASON = {
  blocked: { label: "Waits for you", color: "blocked" },
  ci: { label: "CI failed", color: "working" },
  conflict: { label: "Merge conflict", color: "working" },
  changes: { label: "Changes requested", color: "working" },
  comments: { label: "Review comments", color: "done" },
  asks: { label: "Asks you", color: "done" },
  stalled: { label: "Stopped midway", color: "working" },
  done: { label: "Finished, not seen", color: "done" },
  ready: { label: "Ready to merge", color: "ansi2" },
};
const SECTIONS = [
  { id: "needs", label: "Needs you" },
  { id: "working", label: "Working" },
  { id: "waiting", label: "Waiting on others" },
  { id: "done", label: "Done" },
  { id: "quiet", label: "Quiet" },
];
const WIDTH = 880; // the list's column: lines stay readable on a wide window
const MEMBERS_SHOWN = 8; // agent rows in one card; the rest is a count
const DOTS_SHOWN = 10; // agent dots in a thread's row
const SCREEN_LINES = 8; // of a blocked agent's screen, when it shows no dialog

// { [root address]: print and reason }: a dismissed thread stays out of "Needs you" until it
// changes, or needs you for another reason (a brief that came later may find a question).
// Shared, so the sidebar's Work row counts the same threads as the page.
const DISMISSED = "task.dismissed";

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

const prName = (pr) => `${repoAlias(pr.repo)}#${pr.number}`;

// The rule's own words, for a reason no brief explains.
function ruleText(reason, row) {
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
  if (reason === "stalled") return row.brief?.why || "Stopped before the work was finished";
  if (reason === "ready") return `${open.filter(mergeable).map(prName).join(", ")}: approved`;
  return "";
}
const failing = (pr) => pr.ci === "FAILURE" || pr.ci === "ERROR";
const changesAsked = (pr) => pr.review === "CHANGES_REQUESTED";
const conflicting = (pr) => Boolean(pr.conflict);
const commented = (pr) => pr.unresolved > 0;
const mergeable = (pr) => !pr.draft && pr.review === "APPROVED";

// Replies the rules know without a brief. They show like a brief's, with the text they send.
function ruleChoices(reason, row) {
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
  if (reason === "stalled")
    return [
      {
        label: "Tell it to go on",
        action: "send",
        target: row.root.address,
        text: "Go on from where you stopped.",
      },
    ];
  return [];
}

// Every thread as the page shows it.
function inboxRows() {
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
  const dismissed = shared(DISMISSED) ?? {};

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
    const print = threadPrint(thread, ofThread);
    const saved = briefs[root.address]?.created === root.created_ms ? briefs[root.address] : null;
    const current = saved?.print === print ? saved : null;
    const brief = current && !current.failed ? current : null;
    const statuses = members.map((member) => member.status);
    const found = attention({ statuses, prs: ofThread, brief });
    const mark = `${print}#${found}`;
    const reason = found !== "blocked" && dismissed[root.address] === mark ? null : found;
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
      canDismiss: Boolean(found) && found !== "blocked",
      section: sectionOf({ statuses, prs: ofThread, reason, brief }),
      status: ["blocked", "done", "working"].find((s) => statuses.includes(s)) ?? "idle",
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
const target = (row) =>
  row.members.find((m) => m.status === "blocked") ??
  row.members.find((m) => m.agent.address === row.choices.find((c) => c.target)?.target) ??
  row.members.find((m) => m.status === "done") ??
  row.members[0];

function jump(member) {
  if (member.depth === 0 && member.pane) run("pane.focus", { pane: member.pane.pane });
  else run(member.pane ? "agent.focus" : "terminal.peek", { terminal: member.agent.address });
  showBoard(false);
}

const firstLine = (text) => (text ?? "").trim().split("\n")[0];

// A reply goes out once: the buttons give way to "Sent" until the thread changes.
function send(cx, view, row, choice) {
  view.acted.set(row.key, row.print);
  cx.notify();
  cx.spawn(async (cx) => {
    const result = await hc(["send", choice.target, choice.text]).catch(() => null);
    if (result?.code === 0) return;
    view.acted.delete(row.key);
    notify({
      title: "The message was not sent",
      body: firstLine(result?.stderr) || `to ${choice.target}`,
      level: "error",
    });
    cx.notify();
  });
}

// Your own words to an agent, typed in its card. The page has one field: it moves to the
// card you reply in. Enter sends, and leaving it empty puts the "Reply" row back.
function startReply(cx, view, row, member) {
  if (!view.reply) {
    const field = InputState.new({ placeholder: "Your reply. Enter sends it" });
    field.on("submit", (_e, cx) => {
      const text = field.value().trim(),
        to = view.replyTo;
      if (!text || !to) return;
      view.replyTo = null;
      field.set_value("");
      send(cx, view, to, { target: to.target, text });
    });
    field.on("blur", (_e, cx) => {
      if (field.value().trim()) return;
      view.replyTo = null;
      cx.notify();
    });
    view.reply = field;
  }
  view.replyTo = { key: row.key, print: row.print, target: member.agent.address };
  view.reply.set_value("");
  view.reply.focus();
  cx.notify();
}

// Presses a key in a blocked agent only if its screen still shows what the card showed.
function press(cx, view, row, member, shown, key) {
  cx.spawn(async (cx) => {
    const now = await hc(["read", member.agent.address]).catch(() => null);
    if (now?.code !== 0 || screenEnd(now.stdout) !== shown)
      return notify({
        title: "The screen changed, nothing was pressed",
        body: "Open the agent and answer there.",
        level: "warning",
      });
    const result = await hc(["keys", member.agent.address, key]).catch(() => null);
    if (result?.code !== 0)
      return notify({
        title: "The key was not pressed",
        body: firstLine(result?.stderr),
        level: "error",
      });
    view.acted.set(row.key, row.print);
    cx.notify();
  });
}

// One thread in one row: its state, repo and title, then what a brief or recap says about
// it, its PRs, a dot per agent, and since when. Click: open the agent that matters.
function threadRow(ui, view, row, now, { note = null, more = [] } = {}) {
  const { t } = ui;
  const repo = repoOf(row.space?.name ?? "", row.pane?.cwd ?? row.root.cwd);
  const head = row.members[0];
  return ui
    .row(`in-row-${row.key}`, null, () => jump(target(row)))
    .when(Boolean(row.tab), (el) =>
      el.on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openKindMenu(row.tab.id, { tabSpace: row.space.id });
      }),
    )
    .child(ui.slot(statusMark(t, row.status, `in-${row.key}`)))
    .when(Boolean(repo), (el) =>
      el.child(spacePill(t, repoSpace(row.allSpaces, repo, row.space?.id), repoAlias(repo))),
    )
    .child(
      div()
        .flex_shrink(1)
        .min_w(0)
        .truncate()
        .text_color(row.status === "idle" ? t.muted : t.foreground)
        .child(head.label),
    )
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_size(SMALL)
        .text_color(t.dim)
        .child(note ?? ""),
    )
    .children(row.prs.map((pr) => prChip(t, pr)))
    .when(row.members.length > 1, (el) =>
      el.child(
        h_flex()
          .id(`in-dots-${row.key}`)
          .flex_none()
          .items_center()
          .tooltip(`${row.members.length} agents`)
          .children(
            row.members
              .slice(0, DOTS_SHOWN)
              .map((m) => statusMark(t, m.status, `in-dot-${m.agent.address}`)),
          )
          .when(row.members.length > DOTS_SHOWN, (dots) =>
            dots.child(ui.small(`+${row.members.length - DOTS_SHOWN}`)),
          ),
      ),
    )
    .when(row.changed > 0, (el) => el.child(ui.small(duration(now - row.changed))))
    .children(more);
}

// An action as a row: what it does in front, what exactly it sends or presses behind.
const actionRow = (ui, id, label, detail, onClick, tip = detail) =>
  ui
    .row(id, null, (_e, cx) => {
      cx.stop_propagation();
      onClick(cx);
    })
    .tooltip(tip)
    .child(ui.slot(svg("mods/workspace-chrome/chevron-right.svg").size(12).text_color(ui.t.dim)))
    .child(div().flex_none().font_medium().child(label))
    .child(div().flex_1().min_w(0).truncate().text_size(SMALL).text_color(ui.t.dim).child(detail));

// A reply with what it does: you see the exact text before it goes to an agent.
function choiceRow(ui, view, row, choice, i) {
  const id = `in-choice-${row.key}-${i}`;
  if (choice.action === "open_pr") {
    const pr = row.prs.find((pr) => pr.url === choice.text);
    return actionRow(ui, id, choice.label, pr ? `opens ${prName(pr)}` : choice.text, (cx) =>
      openUrl(cx, choice.text),
    );
  }
  const to = row.members.find((m) => m.agent.address === choice.target);
  const whom = to?.depth === 0 ? "the parent" : (to?.label ?? choice.target);
  const says = `says “${choice.text}”${row.members.length > 1 ? ` to ${whom}` : ""}`;
  return actionRow(ui, id, choice.label, says, (cx) => send(cx, view, row, choice));
}

// "Reply": your own answer to the agent the thread waits on. A blocked agent takes no
// message, only an answer to its dialog.
function replyRow(ui, view, row) {
  const { t } = ui;
  const member = target(row);
  if (member.status === "blocked") return null;
  if (view.replyTo?.key !== row.key || !view.reply) {
    const whom =
      row.members.length > 1 ? ` to ${member.depth === 0 ? "the parent" : member.label}` : "";
    return actionRow(ui, `in-reply-${row.key}`, "Reply", `type your own answer${whom}`, (cx) =>
      startReply(cx, view, row, member),
    );
  }
  return div()
    .py(AIR)
    .child(
      Input.new(view.reply)
        .h(CONTROL)
        .items_center()
        .px(PAD)
        .rounded(RADIUS_SM)
        .border_1()
        .border_color(t.accent)
        .bg(t.background)
        .text_size(TEXT)
        .text_color(t.foreground),
    );
}

// Lines of a blocked agent's screen, in the terminal's font: you read what you answer.
function screenBox(ui, lines) {
  const { t } = ui;
  return v_flex()
    .my(AIR)
    .p(PAD)
    .rounded(RADIUS_SM)
    .bg(t.background)
    .border_1()
    .border_color(t.border)
    .font_family(settings()?.font_family ?? "monospace")
    .text_size(SMALL)
    .text_color(t.muted)
    .children(
      lines.map((line) =>
        div()
          .h(LINE - 2)
          .truncate()
          .child(line),
      ),
    );
}

function memberRow(ui, row, member) {
  const { t } = ui;
  return ui
    .row(`in-m-${member.agent.address}`, null, (_e, cx) => {
      cx.stop_propagation();
      jump(member);
    })
    .pl(Math.min(member.depth - 1, 4) * (SLOT + GAP))
    .child(ui.slot(statusMark(t, member.status, `in-m-${member.agent.address}`)))
    .child(ui.fill(member.label, member.status === "idle" ? t.muted : t.foreground));
}

// A small text action under a card: quiet until you point at it.
const link = (ui, id, label, onClick, tip = null) =>
  div()
    .id(id)
    .flex_none()
    .text_size(SMALL)
    .text_color(ui.t.dim)
    .cursor_pointer()
    .hover((s) => s.text_color(ui.t.foreground))
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      onClick(cx);
    })
    .child(label);

// A thread that needs you, as a card's rows: the thread, why it needs you, what its agent
// shows, what you can do, and its other agents.
function needsRows(ui, view, row, now) {
  const { t } = ui;
  const reason = REASON[row.reason];
  const acted = view.acted.get(row.key) === row.print;
  const open = row.prs.filter((pr) => !pr.merged);
  const pr =
    row.reason === "ci"
      ? open.find(failing)
      : row.reason === "changes"
        ? open.find(changesAsked)
        : row.reason === "conflict"
          ? open.find(conflicting)
          : row.reason === "comments"
            ? open.find(commented)
            : row.reason === "ready"
              ? open.find(mergeable)
              : null;
  // A brief knows what an agent asks; the rules know the rest better.
  const briefed = ["asks", "blocked", "stalled"].includes(row.reason) ? row.brief?.why : null;
  const why = briefed || (row.reason === "asks" ? row.brief.status : ruleText(row.reason, row));
  const status = row.brief?.status && row.brief.status !== why ? row.brief.status : null;
  const others = row.members.slice(1);

  // A dialog shows as its question and one row per option; any other screen, as its end.
  const screens = row.members
    .filter((member) => member.status === "blocked")
    .map((member) => ({ member, text: row.screens[member.agent.address]?.text }))
    .filter((shown) => shown.text)
    .map((shown) => ({ ...shown, dialog: screenDialog(shown.text) }));
  const shownLines = ({ text, dialog }) =>
    dialog
      ? dialog.question
      : text
          .split("\n")
          .filter((line) => line.trim())
          .slice(-SCREEN_LINES);
  const options = (shown) =>
    (shown.dialog?.options ?? []).map((option) =>
      actionRow(
        ui,
        `in-key-${shown.member.agent.address}-${option.key}`,
        option.label,
        option.note,
        (cx) => press(cx, view, row, shown.member, shown.text, option.key),
        `Presses ${option.key} in the agent, if its screen still shows this`,
      ),
    );
  const actions = acted
    ? [ui.row(`in-sent-${row.key}`).child(ui.small("Sent. Waiting for the agent."))]
    : [
        ...screens.flatMap(options),
        ...row.choices.map((choice, i) => choiceRow(ui, view, row, choice, i)),
        replyRow(ui, view, row),
      ].filter(Boolean);

  return [
    threadRow(ui, view, row, now),
    BREAK,
    v_flex()
      .py(AIR)
      .child(div().line_height(1.5).child(why))
      .child(
        h_flex()
          .gap(GAP)
          .text_size(SMALL)
          .line_height(1.5)
          .child(
            div()
              .flex_none()
              .text_color(t[reason.color] ?? t.dim)
              .child(reason.label),
          )
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .text_color(t.dim)
              .child(status ?? ""),
          )
          .when(Boolean(pr), (el) =>
            el.child(
              link(ui, `in-pr-${row.key}`, `Open ${prName(pr)}`, (cx) => openUrl(cx, pr.url)),
            ),
          )
          .child(
            link(
              ui,
              `in-peek-${row.key}`,
              "Peek",
              () => run("terminal.peek", { terminal: target(row).agent.address }),
              "Look at the agent over this page",
            ),
          )
          .when(row.canDismiss, (el) =>
            el.child(
              link(
                ui,
                `in-dismiss-${row.key}`,
                "Dismiss",
                () => setShared(DISMISSED, { ...shared(DISMISSED), [row.key]: row.mark }),
                "Hide it here until something in this thread changes",
              ),
            ),
          ),
      ),
    row.briefFailed && !row.brief
      ? ui
          .row(`in-nobrief-${row.key}`)
          .child(ui.small("No brief: the last try failed. It tries again in a few minutes."))
      : null,
    ...screens
      .filter((shown) => shownLines(shown).length)
      .map((shown) => screenBox(ui, shownLines(shown))),
    actions.length ? BREAK : null,
    ...actions,
    others.length ? BREAK : null,
    ...others.slice(0, MEMBERS_SHOWN).map((member) => memberRow(ui, row, member)),
    others.length > MEMBERS_SHOWN
      ? ui.row(`in-more-${row.key}`).child(ui.small(`and ${others.length - MEMBERS_SHOWN} more`))
      : null,
  ];
}

// Closing ends the agents in the tab, so the link asks once more.
function closeLink(ui, view, row) {
  const sure = view.closing === row.key;
  return link(
    ui,
    `in-close-${row.key}`,
    sure ? "Close the tab?" : "Close",
    (cx) => {
      if (sure) run("tab.close", { id: row.tab.id });
      view.closing = sure ? null : row.key;
      cx.notify();
    },
    "Closes this thread's tab and ends its agents",
  );
}

// One of your open PRs that no agent works on.
const prRow = (ui, pr, now) =>
  ui
    .row(`in-pr-row-${pr.url}`, pr.url)
    .child(ui.slot(svg("mods/workspace-chrome/git-branch.svg").size(SLOT).text_color(ui.t.dim)))
    .child(ui.small(repoAlias(pr.repo)))
    .child(ui.fill(bare(pr.title), ui.t.muted))
    .child(prChip(ui.t, pr))
    .child(ui.small(duration(now - pr.updated)));

export function inbox(view, t) {
  // With the terminals covered there may be no focused tab: that is not a move.
  const focusedTab = focused()?.tab,
    openedFrom = shared("task.boardFrom");
  if (focusedTab && openedFrom && focusedTab !== openedFrom && boardShown()) showBoard(false);

  view.acted ??= new Map(); // root address → the print it had when you replied
  const ui = cardKit(t);
  const now = Date.now();
  const { rows, waiting, allSpaces } = inboxRows();
  for (const row of rows) row.allSpaces = allSpaces;

  // Threads that are gone: forget what you did with them.
  const alive = new Set(rows.map((row) => row.key));
  for (const key of view.acted.keys()) if (!alive.has(key)) view.acted.delete(key);
  if (view.closing && !alive.has(view.closing)) view.closing = null;
  const dismissed = shared(DISMISSED) ?? {};
  if (Object.keys(dismissed).some((key) => !alive.has(key)))
    setShared(
      DISMISSED,
      Object.fromEntries(Object.entries(dismissed).filter(([key]) => alive.has(key))),
    );

  const noteOf = (row) =>
    (row.section === "waiting" && row.brief?.why) || row.brief?.status || row.recap;
  const line = (row) =>
    threadRow(ui, view, row, now, {
      note: noteOf(row),
      more: row.section === "done" && row.ownsTab ? [closeLink(ui, view, row)] : [],
    });
  const DOT = { needs: t.blocked, working: t.working };
  const parts = SECTIONS.map(({ id, label }) => {
    const ofSection = rows.filter((row) => row.section === id);
    const prs = id === "waiting" ? waiting : [];
    const cards =
      id === "needs"
        ? ofSection.map((row) => needsRows(ui, view, row, now))
        : [[...ofSection.map(line), ...prs.map((pr) => prRow(ui, pr, now))]];
    const folded = view.folded.has(id);
    return {
      count: ofSection.length + prs.length,
      el: () =>
        section(ui, `in-${id}`, {
          icon: ui.mark(DOT[id] ?? t.dim),
          name: label,
          meta: String(ofSection.length + prs.length),
          onClick: (_e, cx) => {
            if (folded) view.folded.delete(id);
            else view.folded.add(id);
            cx.notify();
          },
          cards: folded ? [] : cards,
        }),
    };
  }).filter((part) => part.count);

  const calm = rows.length > 0 && !rows.some((row) => row.section === "needs");
  const hint = !parts.length
    ? "No agents open. Start one with New work (⌘⇧N). Your open PRs show up here too."
    : calm
      ? "Nothing needs you."
      : null;
  return v_flex()
    .size_full()
    .min_h(0)
    .rounded(RADIUS)
    .bg(t.background)
    .text_size(TEXT)
    .text_color(t.foreground)
    .child(
      v_flex()
        .id("in-list")
        .flex_1()
        .min_h(0)
        .overflow_y_scrollbar()
        .p(EDGE)
        .child(
          v_flex()
            .w_full()
            .max_w(WIDTH)
            .mx_auto()
            .gap(SECTION)
            .when(Boolean(hint), (el) =>
              el.child(div().text_size(SMALL).text_color(t.dim).child(hint)),
            )
            .children(parts.map((part) => part.el())),
        ),
    );
}

// The "next" command: straight to the agent of the thread that needs you most.
export function openNext() {
  const row = inboxRows().rows.find((row) => row.section === "needs");
  if (row) jump(target(row));
  else notify({ title: "Nothing needs you" });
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

export function bar(t) {
  const fetched = shared("task.prs") ?? {};
  const { needs, total } = summary();
  return h_flex()
    .size_full()
    .min_w(0)
    .px(10)
    .gap(3)
    .items_center()
    .bg(t.chrome)
    .border_b(1)
    .border_color(t.border)
    .child(
      h_flex()
        .h(29)
        .px(10)
        .gap(7)
        .rounded(7)
        .items_center()
        .flex_none()
        .text_size(12.8)
        .border(1)
        .border_color(t.border)
        .bg(t.raised)
        .text_color(t.foreground)
        .child(svg("mods/workspace-chrome/circle-check.svg").size(14).text_color(t.muted))
        .child("Work")
        .child(
          div()
            .text_color(t.dim)
            .child(needs ? `${needs} of ${total}` : String(total)),
        ),
    )
    .child(div().flex_1())
    .when(Boolean(fetched.error), (el) =>
      el.child(
        div()
          .min_w(0)
          .truncate()
          .px(8)
          .text_size(12)
          .text_color(t.blocked)
          .tooltip(fetched.error)
          .child("GitHub failed"),
      ),
    )
    .child(
      h_flex()
        .id("w-refresh")
        .h(26)
        .px(8)
        .gap(5)
        .flex_none()
        .items_center()
        .rounded(6)
        .text_size(12)
        .text_color(t.muted)
        .hover((s) => s.bg(t.hover))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .tooltip("Refresh PRs")
        .on_click(() => setShared("task.refreshPrs", Date.now()))
        .child(svg("mods/workspace-chrome/git-branch.svg").size(14))
        .child(fetched.at ? `PRs ${duration(Date.now() - fetched.at)} ago` : "PRs…"),
    );
}
