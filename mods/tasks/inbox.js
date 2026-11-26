// The Inbox: the page behind the sidebar's Work row. One card per thread (a top-level agent
// and every agent under it), the ones that need you first. Rules say which thread needs you
// (lib/threads.js); a brief from mods/lasso-data says what it asks and which replies fit.
// A brief shows only while its thread is as it was when the brief was made.
//
// Shared state this file writes (mods/lasso-data writes the rest):
//   task.dismissed  { [root address]: print and reason }  the cards you dismissed

import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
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
import { spacePill, statusIcon, icon, repoSpace, forget } from "./look.js";
import {
  tintOf,
  workingTitle,
  boardShown,
  leadPanes,
  repoAlias,
  threadsOf,
  threadPrs,
  threadPrint,
  attention,
  sectionOf,
  screenEnd,
  screenOptions,
  REASONS,
} from "./lib/shared.js";
import { context, duration, statusOf, childLabel, repoOf, bare, openKindMenu } from "./work.js";
import { title } from "./titles.js";
import { showBoard, prChip, header, openUrl } from "./board.js";

const REASON = {
  blocked: { label: "Waits for you", color: "blocked" },
  ci: { label: "CI failed", color: "blocked" },
  changes: { label: "Changes requested", color: "ansi3" },
  asks: { label: "Asks you", color: "accent" },
  done: { label: "Finished, not seen", color: "done" },
  ready: { label: "Ready to merge", color: "ansi2" },
};
const SECTIONS = [
  { id: "needs", label: "Needs you", color: "blocked" },
  { id: "working", label: "Working", color: "working" },
  { id: "quiet", label: "Quiet", color: "dim" },
  { id: "finished", label: "Finished", color: "dim" },
];
const MEMBERS_SHOWN = 8; // agent rows in one card; the rest is a count
const SCREEN_LINES = 16; // a dialog with four options and their notes
const INDENT = 28; // a card's body starts under its title: the status icon and the gap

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
  if (reason === "ci") return `${open.filter(failing).map(prName).join(", ")}: checks failed`;
  if (reason === "changes")
    return `${open.filter(changesAsked).map(prName).join(", ")}: a reviewer asked for changes`;
  if (reason === "done") return "Finished while you were away";
  if (reason === "ready") return `${open.filter(mergeable).map(prName).join(", ")}: approved`;
  return "";
}
const failing = (pr) => pr.ci === "FAILURE" || pr.ci === "ERROR";
const changesAsked = (pr) => pr.review === "CHANGES_REQUESTED";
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
  const { info, prs } = context(allPanes);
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
      section: sectionOf({ statuses, prs: ofThread, reason }),
      status: ["blocked", "done", "working"].find((s) => statuses.includes(s)) ?? "idle",
      changed: tab?.changed_at ?? root.created_ms ?? 0,
      recap: recaps[root.address]?.summary ?? null,
      screens,
    };
    row.choices = brief?.choices?.length ? brief.choices : ruleChoices(reason, row);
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

function button(t, id, label, onClick, { primary = false, tip = null } = {}) {
  return h_flex()
    .id(id)
    .h(26)
    .px(10)
    .flex_none()
    .items_center()
    .rounded(6)
    .text_size(12)
    .cursor_pointer()
    .border(1)
    .border_color(primary ? t.solid : t.border)
    .bg(primary ? t.solid : t.raised)
    .text_color(primary ? t.solid_foreground : t.foreground)
    .when(!primary, (el) => el.hover((s) => s.bg(t.hover)))
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      onClick(cx);
    })
    .child(label);
}

const dimLine = (t, text) =>
  div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim).tooltip(text).child(text);

// A reply with what it does: you see the exact text before it goes to an agent.
function choiceRow(t, view, row, choice, i) {
  const id = `in-choice-${row.key}-${i}`;
  if (choice.action === "open_pr") {
    const pr = row.prs.find((pr) => pr.url === choice.text);
    return h_flex()
      .gap(8)
      .items_center()
      .child(button(t, id, choice.label, (cx) => openUrl(cx, choice.text), { primary: i === 0 }))
      .child(dimLine(t, pr ? `opens ${prName(pr)}` : choice.text));
  }
  const to = row.members.find((m) => m.agent.address === choice.target);
  const whom = to?.depth === 0 ? "the parent" : (to?.label ?? choice.target);
  const says = `says “${choice.text}”${row.members.length > 1 ? ` to ${whom}` : ""}`;
  return h_flex()
    .gap(8)
    .items_center()
    .child(button(t, id, choice.label, (cx) => send(cx, view, row, choice), { primary: i === 0 }))
    .child(dimLine(t, says));
}

// What a blocked agent shows, in the terminal's font: you read what you approve.
function screenBox(t, text) {
  const lines = text
    .split("\n")
    .filter((line) => line.trim())
    .slice(-SCREEN_LINES);
  return v_flex()
    .px(10)
    .py(8)
    .rounded(6)
    .bg(t.canvas ?? t.raised)
    .border(1)
    .border_color(t.border)
    .font_family(settings()?.font_family ?? "monospace")
    .text_size(11.5)
    .text_color(t.muted)
    .children(lines.map((line) => div().truncate().child(line)));
}

function memberRow(t, view, row, member) {
  const { agent, pane, status } = member;
  return h_flex()
    .id(`in-m-${agent.address}`)
    .h(28)
    .pl(Math.min(member.depth - 1, 4) * 14)
    .pr(6)
    .gap(8)
    .flex_none()
    .rounded(6)
    .items_center()
    .cursor_pointer()
    .hover((el) => el.bg(t.hover))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      jump(member);
    })
    .child(
      statusIcon(
        t,
        `w-${agent.address}`,
        status,
        false,
        icon(agent.program, t.foreground),
        tintOf(t, pane?.cwd, row.space?.id),
        view.redrawIn,
      ),
    )
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_size(12.5)
        .text_color(status === "idle" ? t.muted : t.foreground)
        .tooltip(agent.name || agent.address)
        .child(member.label),
    );
}

// The thread's first line: who it is, its PRs, how many agents, since when. Click: open it.
function headRow(t, view, row, now) {
  const { root, pane, tab, space } = row;
  const repo = repoOf(space?.name ?? "", pane?.cwd ?? root.cwd);
  const tint = tintOf(t, pane?.cwd, space?.id);
  const text = row.members[0].label;
  const working = row.status === "working";
  const note = row.section === "needs" ? null : (row.brief?.status ?? row.recap);
  return h_flex()
    .id(`in-head-${row.key}`)
    .h(34)
    .px(10)
    .gap(10)
    .flex_none()
    .rounded(8)
    .items_center()
    .cursor_pointer()
    .hover((el) => el.bg(t.hover))
    .on_click(() => jump(target(row)))
    .when(Boolean(tab), (el) =>
      el.on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openKindMenu(tab.id, { tabSpace: space.id });
      }),
    )
    .child(
      statusIcon(
        t,
        `w-${row.key}`,
        row.status,
        false,
        icon(root.program, t.foreground),
        tint,
        view.redrawIn,
      ),
    )
    .when(Boolean(repo), (el) =>
      el.child(spacePill(t, repoSpace(row.allSpaces, repo, space?.id), repoAlias(repo))),
    )
    .child(
      h_flex()
        .flex_1()
        .min_w(0)
        .gap(8)
        .items_center()
        .child(
          div()
            .min_w(0)
            .truncate()
            .text_color(row.status === "idle" ? t.muted : t.foreground)
            .child(working ? workingTitle(`w-${row.key}`, text, t, tint) : text),
        )
        .when(Boolean(note), (el) => el.child(dimLine(t, note))),
    )
    .children(row.prs.map((pr) => prChip(t, pr)))
    .when(row.members.length > 1, (el) =>
      el.child(
        div().flex_none().text_size(11).text_color(t.dim).child(`${row.members.length} agents`),
      ),
    )
    .when(row.changed > 0, (el) =>
      el.child(
        div()
          .flex_none()
          .text_size(11)
          .text_color(t.dim)
          .child(duration(now - row.changed)),
      ),
    );
}

// A thread that needs you: why, what the agent shows or asks, and what you can do about it.
function needsCard(t, view, row, now) {
  const reason = REASON[row.reason];
  const blocked = row.members.filter((m) => m.status === "blocked");
  const acted = view.acted.get(row.key) === row.print;
  const open = row.prs.filter((pr) => !pr.merged);
  const pr =
    row.reason === "ci"
      ? open.find(failing)
      : row.reason === "changes"
        ? open.find(changesAsked)
        : row.reason === "ready"
          ? open.find(mergeable)
          : null;
  // A brief knows what a blocked agent asks; the rules know the rest better.
  const briefed = row.reason === "asks" || row.reason === "blocked" ? row.brief?.why : null;
  const why = briefed || (row.reason === "asks" ? row.brief.status : ruleText(row.reason, row));
  const others = row.members.slice(1);

  const screens = blocked
    .map((member) => ({ member, text: row.screens[member.agent.address]?.text }))
    .filter((shown) => shown.text);
  // One button per option of the agent's dialog. None stands out: you read before you pick.
  const keys = (shown) =>
    acted
      ? []
      : screenOptions(shown.text).map((option) =>
          button(
            t,
            `in-key-${shown.member.agent.address}-${option.key}`,
            `${option.key}  ${option.label.length > 40 ? `${option.label.slice(0, 40)}…` : option.label}`,
            (cx) => press(cx, view, row, shown.member, shown.text, option.key),
            { tip: `Presses ${option.key} in the agent, if its screen still shows this` },
          ),
        );

  return v_flex()
    .id(`in-card-${row.key}`)
    .flex_none()
    .mt(6)
    .pb(10)
    .rounded(8)
    .border(1)
    .border_color(t.border)
    .child(headRow(t, view, row, now))
    .child(
      v_flex()
        .pl(10 + INDENT)
        .pr(12)
        .gap(8)
        .child(
          h_flex()
            .gap(8)
            .items_start()
            .child(
              div()
                .flex_none()
                .text_size(12)
                .font_medium()
                .text_color(t[reason.color] ?? t.foreground)
                .child(reason.label),
            )
            .child(div().flex_1().min_w(0).text_size(12.5).line_height(1.45).child(why)),
        )
        .when(why !== row.brief?.status && Boolean(row.brief?.status), (el) =>
          el.child(div().text_size(12).text_color(t.dim).child(row.brief.status)),
        )
        .when(row.briefFailed && !row.brief, (el) =>
          el.child(
            div()
              .text_size(12)
              .text_color(t.dim)
              .child(
                "No brief for this thread: the last try failed. It tries again in a few minutes.",
              ),
          ),
        )
        .children(
          screens.flatMap((shown) => [
            screenBox(t, shown.text),
            ...(keys(shown).length ? [h_flex().gap(6).flex_wrap().children(keys(shown))] : []),
          ]),
        )
        .when(acted, (el) =>
          el.child(div().text_size(12).text_color(t.dim).child("Sent. Waiting for the agent.")),
        )
        .when(!acted, (el) =>
          el.children(row.choices.map((choice, i) => choiceRow(t, view, row, choice, i))),
        )
        .when(others.length > 0, (el) =>
          el.child(
            v_flex()
              .children(
                others.slice(0, MEMBERS_SHOWN).map((member) => memberRow(t, view, row, member)),
              )
              .when(others.length > MEMBERS_SHOWN, (el) =>
                el.child(
                  div()
                    .pl(26)
                    .text_size(12)
                    .text_color(t.dim)
                    .child(`and ${others.length - MEMBERS_SHOWN} more`),
                ),
              ),
          ),
        )
        .child(
          h_flex()
            .gap(6)
            .child(button(t, `in-open-${row.key}`, "Open agent", () => jump(target(row))))
            .when(Boolean(pr), (el) =>
              el.child(
                button(t, `in-pr-${row.key}`, `Open ${prName(pr)}`, (cx) => openUrl(cx, pr.url)),
              ),
            )
            .when(row.canDismiss, (el) =>
              el.child(
                button(
                  t,
                  `in-dismiss-${row.key}`,
                  "Dismiss",
                  () => {
                    setShared(DISMISSED, { ...shared(DISMISSED), [row.key]: row.mark });
                  },
                  { tip: "Hide it here until something in this thread changes" },
                ),
              ),
            ),
        ),
    );
}

// Closing ends the agents in the tab, so the button asks once more.
function closeButton(t, view, row) {
  const sure = view.closing === row.key;
  return button(
    t,
    `in-close-${row.key}`,
    sure ? "Close the tab?" : "Close",
    (cx) => {
      if (sure) run("tab.close", { id: row.tab.id });
      view.closing = sure ? null : row.key;
      cx.notify();
    },
    { tip: "Every PR of this thread is merged. Closes its tab and ends its agents." },
  );
}

function waitingRow(t, pr, now) {
  return h_flex()
    .id(`wait-${pr.url}`)
    .h(34)
    .px(10)
    .gap(10)
    .flex_none()
    .rounded(8)
    .items_center()
    .cursor_pointer()
    .hover((el) => el.bg(t.hover))
    .on_click((_e, cx) => openUrl(cx, pr.url))
    .child(svg("mods/workspace-chrome/git-branch.svg").size(15).flex_none().text_color(t.dim))
    .child(
      h_flex()
        .flex_1()
        .min_w(0)
        .gap(6)
        .items_center()
        .child(
          div()
            .flex_none()
            .text_color(t.dim)
            .child(`${repoAlias(pr.repo)} ·`),
        )
        .child(div().min_w(0).truncate().text_color(t.muted).child(bare(pr.title))),
    )
    .child(prChip(t, pr))
    .child(
      div()
        .flex_none()
        .text_size(11)
        .text_color(t.dim)
        .child(duration(now - pr.updated)),
    );
}

export function inbox(view, t) {
  // With the terminals covered there may be no focused tab: that is not a move.
  const focusedTab = focused()?.tab,
    openedFrom = shared("task.boardFrom");
  if (focusedTab && openedFrom && focusedTab !== openedFrom && boardShown()) showBoard(false);

  view.acted ??= new Map(); // root address → the print it had when you replied
  const now = Date.now();
  const { rows, waiting, allSpaces } = inboxRows();
  for (const row of rows) row.allSpaces = allSpaces;

  // Threads that are gone: forget what you did with them.
  const alive = new Set(rows.map((row) => row.key));
  for (const key of view.acted.keys()) if (!alive.has(key)) view.acted.delete(key);
  if (view.closing && !alive.has(view.closing)) view.closing = null;
  forget(view, new Set(rows.flatMap((row) => row.members.map((m) => m.agent.address))), "w-");
  const dismissed = shared(DISMISSED) ?? {};
  if (Object.keys(dismissed).some((key) => !alive.has(key)))
    setShared(
      DISMISSED,
      Object.fromEntries(Object.entries(dismissed).filter(([key]) => alive.has(key))),
    );

  const line = (row) =>
    row.section === "finished" && row.ownsTab
      ? h_flex()
          .items_center()
          .child(
            div()
              .flex_1()
              .min_w(0)
              .child(headRow(t, view, row, now)),
          )
          .child(
            div()
              .pr(10)
              .child(closeButton(t, view, row)),
          )
      : headRow(t, view, row, now);
  const sections = [
    ...SECTIONS.map((section) => {
      const ofSection = rows.filter((row) => row.section === section.id);
      return {
        ...section,
        color: t[section.color] ?? t.dim,
        count: ofSection.length,
        rows: ofSection.map((row) =>
          section.id === "needs" ? needsCard(t, view, row, now) : line(row),
        ),
      };
    }),
    {
      id: "waiting",
      label: "Waiting on others",
      color: t.dim,
      count: waiting.length,
      rows: waiting.map((pr) => waitingRow(t, pr, now)),
    },
  ].filter((section) => section.count);

  const calm = rows.length > 0 && !rows.some((row) => row.section === "needs");
  const empty = !sections.length;
  return v_flex()
    .size_full()
    .min_h(0)
    .rounded(10)
    .bg(t.background)
    .text_size(13)
    .when(empty || calm, (el) =>
      el.child(
        div()
          .px(20)
          .pt(16)
          .text_size(12)
          .text_color(t.dim)
          .child(
            empty
              ? "No agents open. Start one with New work (⌘⇧N). Your open PRs show up here too."
              : "Nothing needs you.",
          ),
      ),
    )
    .child(
      v_flex()
        .id("in-list")
        .flex_1()
        .min_h(0)
        .px(10)
        .pb(10)
        .overflow_y_scrollbar()
        .children(
          sections.flatMap((section) => [
            header(t, view, `in-${section.id}`, section.label, section.color, section.count),
            ...(view.folded.has(`in-${section.id}`) ? [] : section.rows),
          ]),
        ),
    );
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
