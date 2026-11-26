// The Inbox: the page behind the sidebar's Work row. One row per thread (a top-level agent
// and every agent under it), the ones that need you first. Rules say which thread needs you
// (lib/threads.js); a brief from mods/lasso-data says what it asks and which replies fit.
// A brief shows only while its thread is as it was when the brief was made.
// It is drawn with the Context panel's cards (lib/card.js): one look for both.
//
// Shared state this file writes (mods/lasso-data writes the rest):
//   task.dismissed  { [root address]: print and reason }  the cards you dismissed
//   task.inboxView  "list" | "one"  which of the page's two views shows

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input, InputState, TextView } from "gpui-base";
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
  card,
  section,
  button,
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
// The page's two views: every thread at a glance, or one thread that needs you at a time.
const VIEW = "task.inboxView"; // "list" or "one"
// A column a line of text stays readable in: about 90 characters, and about 75 for the one
// thread you read closely.
const LIST_WIDTH = 720,
  ONE_WIDTH = 600;
const SECTION_ROWS = 5; // rows of a section before "Show all": what a glance takes in
const MEMBERS_SHOWN = 5; // agent rows in the one-thread card; the rest is a count
const DOTS_SHOWN = 8; // agent dots in a thread's row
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
// it, its PRs, a dot per agent, and since when. Click: open the agent that matters, unless
// the caller says otherwise.
function threadRow(
  ui,
  row,
  now,
  { note = null, more = [], onClick = () => jump(target(row)) } = {},
) {
  const { t } = ui;
  const repo = repoOf(row.space?.name ?? "", row.pane?.cwd ?? row.root.cwd);
  const head = row.members[0];
  return ui
    .row(`in-row-${row.key}`, null, onClick)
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

// A real button with what it does beside it: you see the exact text before it goes out.
const act = (ui, id, label, detail, onClick, { primary = false, tip = null } = {}) =>
  h_flex()
    .py(AIR)
    .gap(GAP)
    .items_center()
    .child(
      button(ui.t, id, label, primary)
        .cursor_pointer()
        .hover((s) => s.opacity(0.88))
        .when(Boolean(tip), (el) => el.tooltip(tip))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          onClick(cx);
        }),
    )
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_size(SMALL)
        .text_color(ui.t.dim)
        .tooltip(detail || label)
        .child(detail ?? ""),
    );

// A reply. `primary`: the likely one, the card's one solid button.
function choiceAct(ui, view, row, choice, i, primary) {
  const id = `in-choice-${row.key}-${i}`;
  if (choice.action === "open_pr") {
    const pr = row.prs.find((pr) => pr.url === choice.text);
    return act(
      ui,
      id,
      choice.label,
      pr ? `opens ${prName(pr)}` : choice.text,
      (cx) => openUrl(cx, choice.text),
      { primary },
    );
  }
  const to = row.members.find((m) => m.agent.address === choice.target);
  const whom = to?.depth === 0 ? "the parent" : (to?.label ?? choice.target);
  const says = `says “${choice.text}”${row.members.length > 1 ? ` to ${whom}` : ""}`;
  return act(ui, id, choice.label, says, (cx) => send(cx, view, row, choice), { primary });
}

// "Reply": your own answer to the agent the thread waits on, typed here. A blocked agent
// takes no message, only an answer to its dialog.
function replyAct(ui, view, row) {
  const { t } = ui;
  const member = target(row);
  if (member.status === "blocked") return null;
  if (view.replyTo?.key !== row.key || !view.reply) {
    const whom =
      row.members.length > 1 ? ` to ${member.depth === 0 ? "the parent" : member.label}` : "";
    return act(ui, `in-reply-${row.key}`, "Reply", `type your own answer${whom}`, (cx) =>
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

// What a blocked agent shows, in the terminal's font: you read what you answer. A dialog's
// question is prose the terminal broke into lines, so it wraps here; a screen keeps its lines.
function screenBox(ui, lines, wrap) {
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
      wrap
        ? [div().line_height(1.5).child(lines.join(" "))]
        : lines.map((line) =>
            div()
              .h(LINE - 2)
              .truncate()
              .child(line),
          ),
    );
}

function memberRow(ui, member) {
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

// A small text action: quiet until you point at it.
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

// Why a thread needs you, in words: the brief's when it knows what an agent asks, else the
// rule's. And the PR the reason is about.
function reasonOf(row) {
  const open = row.prs.filter((pr) => !pr.merged);
  const about = {
    ci: failing,
    changes: changesAsked,
    conflict: conflicting,
    comments: commented,
    ready: mergeable,
  }[row.reason];
  const briefed = ["asks", "blocked", "stalled"].includes(row.reason) ? row.brief?.why : null;
  const why = briefed || (row.reason === "asks" ? row.brief.status : ruleText(row.reason, row));
  return {
    ...REASON[row.reason],
    why,
    status: row.brief?.status && row.brief.status !== why ? row.brief.status : null,
    pr: about ? open.find(about) : null,
  };
}

// One thread that needs you, in full, as a card's rows: the thread, why it needs you, what
// its agent said or shows, the buttons to answer with, and its other agents.
function oneRows(ui, view, row, now) {
  const { t } = ui;
  const reason = reasonOf(row);
  const acted = view.acted.get(row.key) === row.print;
  const others = row.members.slice(1);

  // A dialog shows as its question and one button per option; any other screen, as its end.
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
      act(
        ui,
        `in-key-${shown.member.agent.address}-${option.key}`,
        option.label,
        option.note,
        (cx) => press(cx, view, row, shown.member, shown.text, option.key),
        { tip: `Presses ${option.key} in the agent, if its screen still shows this` },
      ),
    );
  const actions = acted
    ? [ui.row(`in-sent-${row.key}`).child(ui.small("Sent. Waiting for the agent."))]
    : [
        ...screens.flatMap(options),
        // One solid button at most: the likely reply. A dialog's options are the agent's own
        // and none is likelier, so then nothing is solid.
        ...row.choices.map((choice, i) =>
          choiceAct(
            ui,
            view,
            row,
            choice,
            i,
            i === 0 && !screens.length && choice.action === "send",
          ),
        ),
        replyAct(ui, view, row),
      ].filter(Boolean);
  // The agent's own words, when it asked in an answer and not in a dialog.
  const said = screens.length ? null : row.brief?.said;

  return [
    threadRow(ui, row, now),
    BREAK,
    v_flex()
      .py(AIR)
      .child(div().line_height(1.5).font_medium().child(reason.why))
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
              .child(reason.status ?? ""),
          ),
      ),
    row.briefFailed && !row.brief
      ? ui
          .row(`in-nobrief-${row.key}`)
          .child(ui.small("No brief: the last try failed. It tries again in a few minutes."))
      : null,
    said
      ? div()
          .py(AIR)
          .text_size(SMALL)
          .text_color(t.muted)
          .line_height(1.5)
          .child(TextView.markdown(`in-said-${row.key}`, said))
      : null,
    ...screens
      .filter((shown) => shownLines(shown).length)
      .map((shown) => screenBox(ui, shownLines(shown), Boolean(shown.dialog))),
    actions.length ? BREAK : null,
    ...actions,
    others.length ? BREAK : null,
    ...others.slice(0, MEMBERS_SHOWN).map((member) => memberRow(ui, member)),
    others.length > MEMBERS_SHOWN
      ? ui.row(`in-more-${row.key}`).child(ui.small(`and ${others.length - MEMBERS_SHOWN} more`))
      : null,
  ];
}

// The one-at-a-time view: the thread that needs you most, alone, then the next one.
function oneView(ui, view, needs, rest, now) {
  const { t } = ui;
  if (!needs.length)
    return [
      div().text_color(t.foreground).child("Nothing needs you."),
      div()
        .text_size(SMALL)
        .text_color(t.dim)
        .child(rest || "No agents open."),
    ];
  // Stay on the thread you look at; when it is gone, the one that took its place.
  const found = needs.findIndex((row) => row.key === view.oneKey);
  const at = found >= 0 ? found : Math.min(view.oneAt ?? 0, needs.length - 1);
  const row = needs[at];
  view.oneKey = row.key;
  view.oneAt = at;
  const reason = reasonOf(row);
  const go = (by) => (_cx_e, cx) => {
    view.oneAt = (at + by + needs.length) % needs.length;
    view.oneKey = needs[view.oneAt].key;
    cx.notify();
  };
  const step = (id, icon, by) =>
    button(t, id, svg(`mods/workspace-chrome/chevron-${icon}.svg`).size(14).text_color(t.muted))
      .px(GAP)
      .when(needs.length > 1, (el) =>
        el
          .cursor_pointer()
          .hover((s) => s.opacity(0.88))
          .on_click(go(by)),
      )
      .when(needs.length < 2, (el) => el.opacity(0.4));
  return [
    h_flex()
      .gap(GAP)
      .items_center()
      .child(ui.mark(t.blocked))
      .child(
        div()
          .flex_1()
          .text_size(SMALL)
          .text_color(t.dim)
          .child(`${at + 1} of ${needs.length} that need you`),
      )
      .child(step("in-prev", "left", -1))
      .child(step("in-next", "right", 1)),
    card(ui, `in-one-${row.key}`, oneRows(ui, view, row, now)),
    h_flex()
      .px(PAD)
      .gap(PAD)
      .child(link(ui, `in-open-${row.key}`, "Open agent", () => jump(target(row))))
      .child(
        link(
          ui,
          `in-peek-${row.key}`,
          "Peek",
          () => run("terminal.peek", { terminal: target(row).agent.address }),
          "Look at the agent over this page",
        ),
      )
      .when(Boolean(reason.pr), (el) =>
        el.child(
          link(ui, `in-pr-${row.key}`, `Open ${prName(reason.pr)}`, (cx) =>
            openUrl(cx, reason.pr.url),
          ),
        ),
      )
      .child(div().flex_1())
      .when(row.canDismiss, (el) =>
        el.child(
          link(
            ui,
            `in-dismiss-${row.key}`,
            "Dismiss",
            () => setShared(DISMISSED, { ...shared(DISMISSED), [row.key]: row.mark }),
            "Hide it until something in this thread changes",
          ),
        ),
      ),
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

// The overview: every thread in one row, by section. A thread that needs you also says why,
// and a click on it opens it in the one-at-a-time view.
function listView(ui, view, rows, waiting, now) {
  const { t } = ui;
  const noteOf = (row) =>
    (row.section === "waiting" && row.brief?.why) || row.brief?.status || row.recap;
  const line = (row) =>
    threadRow(ui, row, now, {
      note: noteOf(row),
      more: row.section === "done" && row.ownsTab ? [closeLink(ui, view, row)] : [],
    });
  const needsLines = (row) => {
    const reason = reasonOf(row);
    const open = () => {
      view.oneKey = row.key;
      setShared(VIEW, "one");
    };
    return [
      threadRow(ui, row, now, { onClick: open }),
      ui
        .row(`in-why-${row.key}`, null, open)
        .child(ui.slot(div()))
        .child(ui.small(reason.label, t[reason.color] ?? t.dim))
        .child(ui.fill(reason.why, t.muted)),
    ];
  };
  const DOT = { needs: t.blocked, working: t.working };
  return SECTIONS.map(({ id, label }) => {
    const ofSection = rows.filter((row) => row.section === id);
    const lines =
      id === "needs"
        ? ofSection.flatMap((row, i) => [i ? BREAK : null, ...needsLines(row)])
        : [
            ...ofSection.map(line),
            ...(id === "waiting" ? waiting : []).map((pr) => prRow(ui, pr, now)),
          ];
    const count = ofSection.length + (id === "waiting" ? waiting.length : 0);
    if (!count) return null;
    // Needs you shows whole: it is what the page is for. The rest shows what a glance takes in.
    const all = id === "needs" || view.expanded.has(id) || count <= SECTION_ROWS;
    const shown = all ? lines : lines.slice(0, SECTION_ROWS);
    const folded = view.folded.has(id);
    return section(ui, `in-${id}`, {
      icon: ui.mark(DOT[id] ?? t.dim),
      name: label,
      meta: String(count),
      onClick: (_e, cx) => {
        if (folded) view.folded.delete(id);
        else view.folded.add(id);
        cx.notify();
      },
      cards: folded
        ? []
        : [
            [
              ...shown,
              all
                ? null
                : ui
                    .row(`in-all-${id}`, null, (_e, cx) => {
                      view.expanded.add(id);
                      cx.notify();
                    })
                    .child(ui.slot(div()))
                    .child(ui.small(`Show all ${count}`)),
            ],
          ],
    });
  }).filter(Boolean);
}

export function inbox(view, t) {
  // With the terminals covered there may be no focused tab: that is not a move.
  const focusedTab = focused()?.tab,
    openedFrom = shared("task.boardFrom");
  if (focusedTab && openedFrom && focusedTab !== openedFrom && boardShown()) showBoard(false);

  view.acted ??= new Map(); // root address → the print it had when you replied
  view.expanded ??= new Set(); // sections that show all their rows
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

  const needs = rows.filter((row) => row.section === "needs");
  const one = shared(VIEW) === "one";
  const count = (id, word) => {
    const n = rows.filter((row) => row.section === id).length;
    return n ? `${n} ${word}` : null;
  };
  const rest = [
    count("working", "working"),
    count("waiting", "waiting on others"),
    count("done", "done"),
  ]
    .filter(Boolean)
    .join(" · ");
  const parts = one ? oneView(ui, view, needs, rest, now) : listView(ui, view, rows, waiting, now);
  const hint = one
    ? null
    : !parts.length
      ? "No agents open. Start one with New work (⌘⇧N). Your open PRs show up here too."
      : !needs.length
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
            .max_w(one ? ONE_WIDTH : LIST_WIDTH)
            .mx_auto()
            .gap(one ? GAP : SECTION)
            .when(one, (el) => el.pt(SECTION))
            .when(Boolean(hint), (el) =>
              el.child(div().text_size(SMALL).text_color(t.dim).child(hint)),
            )
            .children(parts),
        ),
    );
}

// The "view" command: the overview, or one thread at a time.
export const toggleView = () => setShared(VIEW, shared(VIEW) === "one" ? "list" : "one");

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
    .child(
      h_flex()
        .h(29)
        .ml(GAP)
        .p(2)
        .gap(2)
        .flex_none()
        .rounded(7)
        .border(1)
        .border_color(t.border)
        .children(
          [
            ["list", "Overview"],
            ["one", "One at a time"],
          ].map(([id, label]) => {
            const on = (shared(VIEW) === "one") === (id === "one");
            return h_flex()
              .id(`w-view-${id}`)
              .h_full()
              .px(10)
              .items_center()
              .rounded(5)
              .text_size(12.8)
              .text_color(on ? t.foreground : t.dim)
              .when(on, (el) => el.bg(t.raised))
              .when(!on, (el) => el.cursor_pointer().hover((s) => s.text_color(t.foreground)))
              .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
              .on_click(() => setShared(VIEW, id))
              .child(label);
          }),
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
