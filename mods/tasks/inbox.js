// The Inbox: the page behind the sidebar's Work row. One row per thread (a top-level agent
// and every agent under it), the ones that need you first. Rules say which thread needs you
// (lib/threads.js); a brief from mods/lasso-data says what it asks and which replies fit.
// A brief shows only while its thread is as it was when the brief was made.
// This file draws the page, with the Context panel's cards (lib/card.js). inbox-rows.js
// builds what it shows and inbox-actions.js does what its buttons and keys ask.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input, TextView } from "gpui-base";
import { run, shared, setShared, focused, settings } from "herdr";
import { spacePill, statusMark, repoSpace } from "./look.js";
import {
  boardShown,
  repoAlias,
  screenDialog,
  cardKit,
  section,
  keyChip,
  solid,
  fadeText,
  openUrl,
  BREAK,
  AIR,
  HOVER,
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
import { duration, repoOf, bare, openKindMenu } from "./work.js";
import { showBoard, prChip } from "./board.js";
import {
  SECTIONS,
  VIEW,
  DISMISSED,
  ANSWERED,
  prName,
  inboxRows,
  target,
  reasonOf,
  summary,
} from "./inbox-rows.js";
import {
  jump,
  send,
  startReply,
  press,
  dismiss,
  togglePeek,
  openRow,
  keyDown,
  toggleView,
} from "./inbox-actions.js";
export { summary, toggleView };

// The page's two views: every thread at a glance, or one thread that needs you at a time.
// One column for both views, so nothing jumps when you switch: about 90 characters wide,
// which a line of text stays readable in.
const WIDTH = 720;
const SECTION_ROWS = 5; // rows of a section before "Show all": what a glance takes in
const MEMBERS_SHOWN = 5; // agent rows in the one-thread card; the rest is a count
const DOTS_SHOWN = 8; // agent dots in a thread's row
const SCREEN_LINES = 8; // of a blocked agent's screen, when it shows no dialog

// Code and ticket names read as code. A brief marks them with backticks; a ticket id it
// forgot gets them here.
const TICKET_ID = /(`[^`]*`)|\b([A-Z]{2,6}-\d+)\b/g;
const coded = (text) => (text ?? "").replace(TICKET_ID, (all, code, id) => code ?? `\`${id}\``);
// A code span: the terminal's font on a quiet chip.
const codeChip = (ui, text) =>
  div()
    .flex_none()
    .px(4)
    .rounded(4)
    .bg(ui.t.hover)
    .font_family(settings()?.font_family ?? "monospace")
    .text_size(SMALL - 0.5)
    .child(text);
// Text as its parts, [{ text, code }]: plain runs and code spans.
const parts = (text) =>
  coded(text)
    .split("`")
    .map((part, at) => ({ text: part, code: at % 2 === 1 }))
    .filter((part) => part.text);
// One line of text with its code spans, for a row that fades at its end.
const inlineRow = (ui, text) =>
  h_flex()
    .flex_none()
    .gap(3)
    .items_center()
    .children(
      parts(text).map((part) =>
        part.code ? codeChip(ui, part.text) : div().flex_none().child(part.text.trim()),
      ),
    );
// Wrapped text with its code spans, for the one-at-a-time card: word by word, so it breaks
// like text and keeps the color and size of where it stands.
const WORD_GAP = 3.25; // a space of the interface font, at the sizes the card uses
const flow = (ui, text) =>
  h_flex()
    .flex_wrap()
    .items_center()
    .gap_x(WORD_GAP)
    .children(
      parts(text).flatMap((part) =>
        part.code
          ? [codeChip(ui, part.text)]
          : part.text
              .split(/\s+/)
              .filter(Boolean)
              .map((word) => div().flex_none().child(word)),
      ),
    );

// A row's color: the fade at the end of its text is painted, so it must know (lib/fade-text.js).
// `on`: the keyboard is on this row.
const rowBg = (ui, view, id, on) =>
  solid(on ? ui.t.selected : view.hover === id ? ui.t.hover : ui.t.surface, ui.t.surface);
const tracksHover = (view, id) => (over, cx) => {
  if (over) view.hover = id;
  else if (view.hover === id) view.hover = null;
  cx.notify();
};
// A card row that knows its color. Text that does not fit fades out in it, never "…".
const fadeRow = (ui, view, id, on, onClick, url = null) =>
  ui
    .row(id, url, onClick)
    .when(on, (el) => el.bg(ui.t.selected))
    .on_hover(tracksHover(view, id));

// One thread in one row: its state, repo and title, then what a brief or recap says about
// it, its PRs, a dot per agent, and since when. Click: open the agent that matters, unless
// the caller says otherwise. `within`: the color of a block that lights up as one and takes
// the click itself; then this row is only a line in it.
function threadRow(
  ui,
  view,
  row,
  now,
  { note = null, more = [], on = false, onClick = () => jump(target(row)), within = null } = {},
) {
  const { t } = ui;
  const id = `in-row-${row.key}`;
  const repo = repoOf(row.space?.name ?? "", row.pane?.cwd ?? row.root.cwd);
  const head = row.members[0];
  const text = h_flex()
    .gap(GAP)
    .items_center()
    .child(
      div()
        .flex_none()
        .text_color(row.status === "idle" ? t.muted : t.foreground)
        .child(head.label),
    )
    .when(Boolean(note), (el) => el.child(inlineRow(ui, note).text_size(SMALL).text_color(t.dim)));
  return (within ? ui.row(id) : fadeRow(ui, view, id, on, onClick))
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
    .child(fadeText(text, within ?? rowBg(ui, view, id, on), id, view))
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

// An answer as a wide button: its key, what it is, and under that exactly what it sends or
// does. All of them start on one edge, so a list of answers reads top to bottom. `picked`:
// the one Enter sends, the card's only accent.
const act = (ui, id, { key, label, detail, run: onClick, tip = null }, picked) =>
  h_flex()
    .id(id)
    .my(AIR)
    .px(PAD)
    .py(GAP)
    .gap(PAD)
    .items_start()
    .rounded(RADIUS_SM)
    .border_1()
    .border_color(picked ? ui.t.accent : ui.t.input)
    .bg(picked ? ui.t.selected : ui.t.raised)
    .cursor_pointer()
    .hover((s) => s.opacity(0.88))
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      onClick(cx);
    })
    .child(keyChip(ui.t, key))
    .child(
      v_flex()
        .flex_1()
        .min_w(0)
        .child(div().line_height(1.5).font_medium().child(label))
        .when(Boolean(detail), (el) =>
          el.child(
            div().text_size(SMALL).line_height(1.5).text_color(ui.t.dim).child(flow(ui, detail)),
          ),
        ),
    );

// What you can answer a thread with, in the order its buttons show and its number keys
// press: the options of a blocked agent's dialog, then the replies, then your own words.
function actionsOf(view, row, screens) {
  const options = screens.flatMap((shown) =>
    (shown.dialog?.options ?? []).map((option) => ({
      label: option.label,
      detail: option.note,
      tip: `Presses ${option.key} in the agent, if its screen still shows this`,
      run: (cx) => press(cx, view, row, shown.member, shown.text, option.key),
    })),
  );
  const whomOf = (member) =>
    row.members.length > 1
      ? ` to ${member?.depth === 0 ? "the parent" : (member?.label ?? "")}`
      : "";
  // A dialog is answered with its own options: a brief's replies beside them would only be
  // more to read.
  const replies = (options.length ? [] : row.choices).map((choice) => {
    if (choice.action === "open_pr") {
      const pr = row.prs.find((pr) => pr.url === choice.text);
      return {
        label: choice.label,
        detail: pr ? `opens ${prName(pr)}` : choice.text,
        run: (cx) => openUrl(cx, choice.text),
      };
    }
    const to = row.members.find((m) => m.agent.address === choice.target);
    return {
      label: choice.label,
      // The agent's own option is its own words already: no need to say them twice.
      detail: row.brief?.own ? null : `says “${choice.text}”${whomOf(to)}`,
      run: (cx) => send(cx, view, row, choice),
    };
  });
  // A blocked agent takes no message, only an answer to its dialog.
  const member = target(row);
  const own =
    member.status === "blocked"
      ? []
      : [
          {
            label: "Reply",
            detail: `type your own answer${whomOf(member)}`,
            reply: true,
            run: (cx) => startReply(cx, view, row, member),
          },
        ];
  return [...options, ...replies, ...own].map((action, i) => ({ ...action, key: String(i + 1) }));
}

// The field you type your own reply in, in place of its "Reply" button.
const replyField = (ui, view) =>
  div()
    .py(AIR)
    .child(
      Input.new(view.reply)
        .h(CONTROL)
        .items_center()
        .px(PAD)
        .rounded(RADIUS_SM)
        .border_1()
        .border_color(ui.t.accent)
        .bg(ui.t.background)
        .text_size(TEXT)
        .text_color(ui.t.foreground),
    );

// What a blocked agent shows, in the terminal's font: you read what you answer. A dialog's
// question is prose the terminal broke into lines, so it wraps here; a screen keeps its
// lines, cut at the box's edge.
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
              .overflow_hidden()
              .whitespace_nowrap()
              .child(line),
          ),
    );
}

function memberRow(ui, view, member) {
  const { t } = ui;
  const id = `in-m-${member.agent.address}`;
  const label = div()
    .flex_none()
    .text_color(member.status === "idle" ? t.muted : t.foreground)
    .child(member.label);
  return fadeRow(ui, view, id, false, (_e, cx) => {
    cx.stop_propagation();
    jump(member);
  })
    .pl(Math.min(member.depth - 1, 4) * (SLOT + GAP))
    .child(ui.slot(statusMark(t, member.status, id)))
    .child(fadeText(label, rowBg(ui, view, id, false), id, view));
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

// One thread that needs you, as a card's rows: the thread, why it needs you in one sentence,
// the buttons to answer with, and its other agents.
function oneRows(ui, view, row, now, actions, pick) {
  const { t } = ui;
  const reason = reasonOf(row);
  const others = row.members.slice(1);
  const replying = view.replyTo?.key === row.key && view.reply;
  const lines = actions.map((action, i) =>
    action.reply && replying
      ? replyField(ui, view)
      : act(ui, `in-act-${row.key}-${i}`, action, i === pick),
  );
  // A dialog shows as its question; any other screen, as its end.
  const shownLines = ({ text, dialog }) =>
    dialog
      ? dialog.question
      : text
          .split("\n")
          .filter((line) => line.trim())
          .slice(-SCREEN_LINES);
  const screens = row.screensShown.filter((shown) => shownLines(shown).length);
  // Enough to decide, and no more. A blocked agent's dialog shows: its exact question is
  // what you answer. Otherwise the brief's few facts show, and the agent's own words (the end
  // of its answer) stay folded until you ask for them.
  const said = screens.length ? null : row.brief?.said;
  const facts = screens.length ? [] : (row.brief?.facts ?? []);
  const wordsOpen = Boolean(said) && view.wordsOpen === row.key;

  return [
    threadRow(ui, view, row, now),
    BREAK,
    // Why it needs you, and nothing else: a small word for the kind, then one sentence.
    v_flex()
      .py(GAP)
      .gap(4)
      .child(
        h_flex()
          .text_size(SMALL)
          .child(
            div()
              .flex_1()
              .text_color(t[reason.color] ?? t.dim)
              .child(reason.label),
          )
          .when(Boolean(said), (el) =>
            el.child(
              link(
                ui,
                `in-words-${row.key}`,
                wordsOpen ? "Hide its words" : "Its own words",
                (cx) => {
                  view.wordsOpen = wordsOpen ? null : row.key;
                  cx.notify();
                },
              ),
            ),
          ),
      )
      .child(div().line_height(1.5).child(flow(ui, reason.why)))
      .children(
        facts.map((fact) =>
          h_flex()
            .gap(GAP)
            .items_start()
            .text_size(SMALL)
            .line_height(1.5)
            .text_color(t.muted)
            .child(
              div()
                .h(LINE - 2)
                .flex()
                .items_center()
                .child(ui.dot(t.dim, 4)),
            )
            .child(div().flex_1().min_w(0).child(flow(ui, fact))),
        ),
      ),
    row.briefFailed && !row.brief
      ? ui
          .row(`in-nobrief-${row.key}`)
          .child(ui.small("No brief: the last try failed. It tries again in a few minutes."))
      : null,
    wordsOpen && said
      ? div()
          .pb(GAP)
          .text_size(SMALL)
          .text_color(t.muted)
          .line_height(1.5)
          .child(TextView.markdown(`in-said-${row.key}`, said))
      : null,
    ...screens.map((shown) => screenBox(ui, shownLines(shown), Boolean(shown.dialog))),
    lines.length ? BREAK : null,
    ...lines,
    others.length ? BREAK : null,
    ...others.slice(0, MEMBERS_SHOWN).map((member) => memberRow(ui, view, member)),
    others.length > MEMBERS_SHOWN
      ? ui.row(`in-more-${row.key}`).child(ui.small(`and ${others.length - MEMBERS_SHOWN} more`))
      : null,
  ];
}

// What you can do in a view besides answering, as one quiet line under it: the key, then
// the word. An item with `run` is also a button, so the pointer and the keyboard share it.
const hints = (ui, items) =>
  h_flex()
    .px(PAD)
    .pt(GAP)
    .gap(PAD)
    .flex_wrap()
    .children(
      items.filter(Boolean).map(({ id, keys = [], does, run: onClick, tip }) =>
        h_flex()
          .id(`in-hint-${id}`)
          .gap(4)
          .items_center()
          .text_size(SMALL)
          .text_color(ui.t.dim)
          .when(Boolean(tip), (el) => el.tooltip(tip))
          .when(Boolean(onClick), (el) =>
            el
              .cursor_pointer()
              .hover((s) => s.text_color(ui.t.foreground))
              .on_click((_e, cx) => {
                cx.stop_propagation();
                onClick(cx);
                cx.notify();
              }),
          )
          .children(keys.map((key) => keyChip(ui.t, key)))
          .child(does),
      ),
    );

// The one-at-a-time view: the thread that needs you most, alone, then the next one.
function oneView(ui, view, needs, rest, now) {
  const { t } = ui;
  if (!needs.length) {
    view.nav = { one: true };
    return [
      div().text_color(t.foreground).child("Nothing needs you."),
      div()
        .text_size(SMALL)
        .text_color(t.dim)
        .child(rest || "No agents open."),
    ];
  }
  // Stay on the thread you look at; when it is gone, the one that took its place.
  const found = needs.findIndex((row) => row.key === view.oneKey);
  const at = found >= 0 ? found : Math.min(view.oneAt ?? 0, needs.length - 1);
  const row = needs[at];
  view.oneKey = row.key;
  view.oneAt = at;
  const reason = reasonOf(row);
  row.screensShown = row.members
    .filter((member) => member.status === "blocked")
    .map((member) => ({ member, text: row.screens[member.agent.address]?.text }))
    .filter((shown) => shown.text)
    .map((shown) => ({ ...shown, dialog: screenDialog(shown.text) }));
  const actions = actionsOf(view, row, row.screensShown);
  const step = (by) => {
    view.oneAt = (at + by + needs.length) % needs.length;
    view.oneKey = needs[view.oneAt].key;
  };
  // The answer Enter sends: the first one (the likely reply, or the dialog's own first
  // option) until the arrows move. One look says both "likely" and "picked".
  const pick = !actions.length
    ? -1
    : view.pick?.key === row.key
      ? Math.min(view.pick.at, actions.length - 1)
      : 0;
  // A card that just appeared ignores Enter for a moment (keyDown): the Enter that opened it,
  // held a little long, must not also send its first answer.
  if (view.shown?.key !== row.key) view.shown = { key: row.key, at: Date.now() };
  // The keys do what the screen shows (keyDown).
  view.nav = { one: true, row, actions, step, pick, shownAt: view.shown.at };
  return [
    // The overview's "Needs you" section, with one thread in it: its header stays where it was.
    section(ui, "in-needs", {
      icon: ui.mark(t.blocked),
      name: "Needs you",
      meta: `${at + 1} of ${needs.length}`,
      cards: [oneRows(ui, view, row, now, actions, pick)],
    }),
    hints(ui, [
      needs.length > 1 && { id: "prev", keys: ["←"], does: "previous", run: () => step(-1) },
      needs.length > 1 && { id: "next", keys: ["→"], does: "next", run: () => step(1) },
      actions.length > 0 && { id: "pick", keys: ["↑", "↓", "↵"], does: "answer" },
      { id: "open", keys: ["O"], does: "open agent", run: () => jump(target(row)) },
      {
        id: "peek",
        keys: ["P"],
        does: view.peeking ? "close peek" : "peek",
        run: (cx) => togglePeek(cx, view, row),
        tip: "Look at the agent over this page",
      },
      reason.pr && {
        id: "pr",
        does: `open ${prName(reason.pr)}`,
        run: (cx) => openUrl(cx, reason.pr.url),
      },
      row.canDismiss && {
        id: "dismiss",
        keys: ["D"],
        does: "dismiss",
        run: () => dismiss(row),
        tip: "Hide it until something in this thread changes",
      },
      view.fromList
        ? { id: "back", keys: ["Esc"], does: "overview", run: () => setShared(VIEW, "list") }
        : { id: "back", keys: ["Esc"], does: "close", run: () => showBoard(false) },
    ]),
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
function prRow(ui, view, pr, now) {
  const id = `in-pr-row-${pr.url}`;
  const title = div().flex_none().text_color(ui.t.muted).child(bare(pr.title));
  return fadeRow(ui, view, id, false, null, pr.url)
    .child(ui.slot(svg("mods/workspace-chrome/git-branch.svg").size(SLOT).text_color(ui.t.dim)))
    .child(ui.small(repoAlias(pr.repo)))
    .child(fadeText(title, rowBg(ui, view, id, false), id, view))
    .child(prChip(ui.t, pr))
    .child(ui.small(duration(now - pr.updated)));
}

// The overview: every thread in one row, by section. A thread that needs you also says why,
// and a click on it opens it in the one-at-a-time view.
function listView(ui, view, rows, waiting, now) {
  const { t } = ui;
  const order = []; // the threads the arrow keys walk, as shown
  const onRow = (row) => view.keyed && view.sel === row.key;
  const noteOf = (row) =>
    row.turn === "answered"
      ? "You answered. Waiting for the agent"
      : (row.section === "waiting" && row.brief?.why) || row.brief?.status || row.recap;
  const line = (row) =>
    threadRow(ui, view, row, now, {
      note: noteOf(row),
      on: onRow(row),
      // Close shows on the row you point at or are on, so a list of done threads stays quiet.
      more:
        row.section === "done" &&
        row.ownsTab &&
        (view.hover === `in-row-${row.key}` || onRow(row) || view.closing === row.key)
          ? [closeLink(ui, view, row)]
          : [],
    });
  // A thread that needs you is two lines that light up and open as one.
  const needsBlock = (row) => {
    const reason = reasonOf(row);
    const id = `in-need-${row.key}`;
    const bg = rowBg(ui, view, id, onRow(row));
    const why = inlineRow(ui, reason.why).text_color(t.muted);
    return v_flex()
      .id(id)
      .mx(-HOVER)
      .px(HOVER)
      .rounded(RADIUS_SM)
      .cursor_pointer()
      .when(onRow(row), (el) => el.bg(t.selected))
      .hover((style) => style.bg(t.hover))
      .on_hover(tracksHover(view, id))
      .on_click(() => openRow(view, row))
      .child(threadRow(ui, view, row, now, { within: bg }))
      .child(
        ui
          .row(`in-why-${row.key}`)
          .child(ui.slot(div()))
          .child(ui.small(reason.label, t[reason.color] ?? t.dim))
          .child(fadeText(why, bg, `in-why-${row.key}`, view)),
      );
  };
  const DOT = { needs: t.blocked, working: t.working };
  const parts = SECTIONS.map(({ id, label }) => {
    const ofSection = rows.filter((row) => row.section === id);
    const prs = id === "waiting" ? waiting : [];
    const count = ofSection.length + prs.length;
    if (!count) return null;
    const folded = view.folded.has(id);
    // Needs you shows whole: it is what the page is for. The rest shows what a glance takes in.
    const all = id === "needs" || view.expanded.has(id) || count <= SECTION_ROWS;
    const shown = folded ? [] : all ? ofSection : ofSection.slice(0, SECTION_ROWS);
    const shownPrs = folded ? [] : prs.slice(0, all ? prs.length : SECTION_ROWS - shown.length);
    order.push(...shown);
    const lines =
      id === "needs"
        ? shown.flatMap((row, i) => [i ? BREAK : null, needsBlock(row)])
        : [...shown.map(line), ...shownPrs.map((pr) => prRow(ui, view, pr, now))];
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
              ...lines,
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
  view.nav = { one: false, order };
  if (parts.length)
    parts.push(
      hints(ui, [
        { id: "move", keys: ["↑", "↓"], does: "move" },
        { id: "open", keys: ["↵"], does: "open" },
        { id: "view", keys: ["Tab"], does: "one at a time", run: () => setShared(VIEW, "one") },
        { id: "close", keys: ["Esc"], does: "close", run: () => showBoard(false) },
      ]),
    );
  return parts;
}

export function inbox(view, t) {
  // With the terminals covered there may be no focused tab: that is not a move.
  const focusedTab = focused()?.tab,
    openedFrom = shared("task.boardFrom");
  if (focusedTab && openedFrom && focusedTab !== openedFrom && boardShown()) showBoard(false);
  // Each time the page opens it takes the keyboard, and shows no row as picked until a key
  // moves.
  const opened = shared("task.boardOpened");
  const justOpened = boardShown() && opened?.at !== view.openedSeen;
  if (view.keys && justOpened) {
    view.openedSeen = opened?.at;
    view.keyed = false;
    view.afterDraw?.(() => view.keys.focus());
  }

  view.expanded ??= new Set(); // sections that show all their rows
  const ui = cardKit(t);
  const now = Date.now();
  const { rows, waiting, allSpaces } = inboxRows();
  for (const row of rows) row.allSpaces = allSpaces;

  // Threads that are gone: forget what you did with them.
  const alive = new Set(rows.map((row) => row.key));
  if (view.closing && !alive.has(view.closing)) view.closing = null;
  for (const state of [DISMISSED, ANSWERED]) {
    const kept = shared(state) ?? {};
    if (Object.keys(kept).some((key) => !alive.has(key)))
      setShared(state, Object.fromEntries(Object.entries(kept).filter(([key]) => alive.has(key))));
  }

  const needs = rows.filter((row) => row.section === "needs");
  const one = shared(VIEW) === "one";
  // Opened from an agent: the page starts on that agent's thread. In the overview its row is
  // picked; one at a time shows it when it needs you, else the most urgent thread as always.
  if (view.keys && justOpened) {
    const from = rows.find((row) =>
      row.members.some((member) => member.agent.address === opened?.terminal),
    );
    view.fromList = false;
    if (from) {
      view.sel = from.key;
      view.keyed = true;
      if (from.section === "needs") view.oneKey = from.key;
    }
  }
  const count = (id, word) => {
    const threads = rows.filter((row) => row.section === id).length;
    return threads ? `${threads} ${word}` : null;
  };
  const rest = [
    count("working", "working"),
    count("waiting", "waiting on others"),
    count("done", "done"),
    count("quiet", "quiet"),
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
  return (
    v_flex()
      .id("in-page")
      .when(Boolean(view.keys), (el) =>
        el.track_focus(view.keys).on_key_down((e, cx) => keyDown(view, e, cx)),
      )
      // A peek covers the page, so a press that reaches the page means the peek is gone, also
      // when its own ✕ closed it.
      .on_mouse_down("left", () => {
        view.peeking = null;
      })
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
              .children(parts),
          ),
      )
  );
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
