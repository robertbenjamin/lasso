import { div, svg } from "gpui-kit";
import { shared } from "herdr";
import { v_flex, h_flex, Input } from "gpui-base";
import {
  readiness,
  linearLinks,
  checkList,
  stackLine,
  afterMerge,
  nextStep,
  withLatest,
} from "./links.js";
import { scrollToPrompt } from "./sources.js";
import {
  prLook,
  pastelFill,
  conf,
  EDGE,
  GAP,
  SECTION,
  LINE,
  ROW,
  RADIUS,
  RADIUS_SM,
  TEXT,
  SMALL,
  tourVeil,
  sectionAction,
  cardKit,
  card,
  section,
  BREAK,
  AIR,
  HOVER,
  SLOT,
  CONTROL,
  PAD,
  STEPS,
} from "./lib/shared.js";

const LABEL = 68; // the relation labels' column: "Blocked by" and "Stacked on" just fit

// Calm: a dot says the state, and nothing is red.
const TONE = { act: "done", good: "ansi2", dim: "dim" };
const CHECK = {
  failed: "working",
  running: "dim",
  passed: "ansi2",
  cancelled: "dim",
  skipped: "dim",
};
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (ms) => {
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

// The shared kit, with this mod's logos.
const kit = (t) => ({
  ...cardKit(t),
  logo: (file, color = t.muted) => svg(`mods/context/${file}.svg`).size(SLOT).text_color(color),
});

// "Blocked by  ●  ABC-4398  Drop the FK": the label column fits the longest label and no
// more, so values line up close to it. An open blocker's label is lit.
function property(ui, id, { label, strong, color, key, title, url, value }) {
  return ui
    .row(id, url)
    .child(
      div()
        .w(LABEL)
        .flex_none()
        .text_size(SMALL)
        .text_color(strong ? ui.t[TONE.act] : ui.t.dim)
        .child(label),
    )
    .child(ui.slot(ui.dot(color, 6)))
    .child(value ?? ui.idTitle(key, title));
}

// A status line: a dot, then the text.
function status(ui, id, { text, tone, url }) {
  return ui
    .row(id, url)
    .child(ui.mark(ui.t[TONE[tone]]))
    .child(ui.fill(text, tone === "act" ? ui.t.foreground : ui.t.muted));
}

// GitHub's answer when we have it (fresher), else the tasks mod's list.
function prOf(view, link) {
  const prData = view.prs[link.url]?.data;
  if (!prData) return view.vm.mine.get(link.url.toLowerCase()) ?? null;
  return {
    title: prData.title,
    merged: prData.state === "MERGED",
    draft: prData.isDraft,
    review: prData.reviewDecision,
    ci: prData.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state ?? null,
  };
}

const issueUrl = (view, link) => link.url ?? view.issues[link.key]?.data?.url ?? null;

// A row in "More from the task": a logo, an ID and a title.
function linkRow(view, ui, link) {
  let logo,
    label,
    meta = null;
  if (link.kind === "issue") {
    const d = view.issues[link.key]?.data;
    [logo, label, meta] = ["linear-logo", ui.idTitle(link.key, d?.title), d?.state?.name];
  } else if (link.kind === "pr") {
    const pr = prOf(view, link);
    [logo, label] = ["github-logo", ui.idTitle(`#${link.number}`, pr?.title ?? link.repo)];
    meta = pr && prLook(ui.t, pr).label;
  } else if (link.kind === "slack")
    [logo, label, meta] = ["slack-logo", ui.fill(slackName(link)), day(link.at)];
  else [logo, label, meta] = ["linear-logo", ui.fill(link.title), "doc"];
  const url = link.kind === "issue" ? issueUrl(view, link) : link.url;
  return ui
    .row(`link-${link.key}`, url)
    .child(ui.slot(ui.logo(logo)))
    .child(label)
    .when(Boolean(meta), (el) => el.child(ui.small(meta)));
}

const SLOTS = {
  ticket: { logo: "linear-logo", label: "Ticket", name: "Linear ticket" },
  pr: { logo: "github-logo", label: "PR", name: "GitHub PR" },
  slack: { logo: "slack-logo", label: "Slack", name: "Slack thread" },
};

// The buttons and the field they open take the same one line, so opening it moves nothing.
// Short labels: three buttons fit one line in the narrowest panel.
function addButtons(view, ui, slots) {
  const { t } = ui;
  return h_flex()
    .id("add-links")
    .h(CONTROL)
    .gap(GAP)
    .children(
      slots.map((slot) =>
        h_flex()
          .id(`add-${slot}`)
          .h(CONTROL)
          .px(PAD)
          .gap(6)
          .flex_none()
          .items_center()
          .rounded(RADIUS_SM)
          .border_1()
          .border_color(t.border)
          .text_size(SMALL)
          .text_color(t.muted)
          .cursor_pointer()
          .hover((s) => s.bg(t.hover).text_color(t.foreground))
          .tooltip(`Link a ${SLOTS[slot].name}`)
          .on_click((_e, cx) => {
            cx.stop_propagation();
            view.openField(cx, slot);
          })
          // Not ui.logo: an svg's own color would stop the hover from lighting it.
          .child(svg(`mods/context/${SLOTS[slot].logo}.svg`).size(14))
          .child(SLOTS[slot].label),
      ),
    );
}

// The field a button opens: paste a link, Enter links it, Esc or × closes it. Text that is no
// link says so inside the field, so its height never changes.
function linkField(view, ui, slot) {
  const { t } = ui;
  return h_flex()
    .id("link-field")
    .on_key_down((e, cx) => {
      if (e.key !== "escape") return;
      cx.stop_propagation();
      view.closeField(cx);
    })
    .h(CONTROL)
    .pl(PAD)
    .pr(6)
    .gap(GAP)
    .items_center()
    .rounded(RADIUS_SM)
    .border_1()
    .border_color(t.accent)
    .bg(t.background)
    .child(ui.logo(SLOTS[slot].logo))
    .child(Input.new(view.fields[slot]).flex_1().min_w(0).text_size(TEXT).text_color(t.foreground))
    .when(Boolean(view.linkError), (el) => el.child(ui.small(view.linkError)))
    .child(
      sectionAction(t, "link-field-close")
        .size(20)
        .text_color(t.dim)
        .tooltip("Cancel (Esc)")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          view.closeField(cx);
        })
        .child(svg("mods/context/close.svg").size(12)),
    );
}

// What can still be linked: the open field, else a button for each empty slot.
function addLinks(view, ui) {
  if (view.adding && view.fields) return linkField(view, ui, view.adding);
  const empty = Object.keys(SLOTS).filter((slot) => !view.vm[slot]);
  return empty.length ? addButtons(view, ui, empty) : null;
}

// The × on a linked section's header: unlinks it, so lasso shows nothing there either.
const unlink = (view, t, slot) =>
  sectionAction(t, `unlink-${slot}`)
    .size(20)
    .text_color(t.dim)
    .tooltip("Unlink")
    .on_click((_e, cx) => {
      cx.stop_propagation();
      view.link(cx, slot, null);
    })
    .child(svg("mods/context/close.svg").size(12));

function linear(view, ui, ticketLink) {
  if (!ticketLink) return null;
  const { t } = ui,
    d = view.issues[ticketLink.key]?.data;
  const rows = [];
  rows.push(
    ui
      .row("issue")
      .child(ui.mark(d?.state?.color))
      .child(ui.fill(ticketLink.key, t.muted))
      .when(Boolean(d), (el) => el.child(ui.small(d.state?.name))),
  );
  if (d) rows.push(ui.text(d.title).font_medium());
  rows.push(BREAK);
  const { blocks, subs } = linearLinks(d);
  if (d?.project)
    rows.push(
      property(ui, "project", { label: "Project", key: d.project.name, url: d.project.url }),
    );
  if (d?.parent)
    rows.push(
      property(ui, "parent", {
        label: "Parent",
        color: d.parent.state?.color,
        key: d.parent.identifier,
        title: d.parent.title,
        state: d.parent.state?.name,
        url: d.parent.url,
      }),
    );
  for (const block of blocks)
    rows.push(
      property(ui, `rel-${block.key}`, {
        label: block.blocked ? "Blocked by" : "Blocks",
        strong: block.blocked && !block.done,
        color: block.state?.color,
        key: block.key,
        title: block.title,
        state: block.state?.name,
        url: block.url,
      }),
    );
  if (subs)
    rows.push(
      property(ui, "subs", {
        label: "Sub-issues",
        color: subs.done === subs.total ? t.ansi2 : t.dim,
        value: h_flex()
          .flex_auto()
          .gap(GAP)
          .items_center()
          .child(ui.small(`${subs.done} of ${subs.total} done`, t.muted))
          .child(
            div()
              .w(48)
              .h(4)
              .flex_none()
              .rounded(2)
              .bg(t.raised)
              .child(
                div()
                  .h_full()
                  .rounded(2)
                  .bg(t.ansi2)
                  .w(Math.round((48 * subs.done) / subs.total)),
              ),
          ),
      }),
    );
  return section(ui, "linear", {
    icon: ui.logo("linear-logo"),
    name: "Linear",
    action: unlink(view, t, "ticket"),
    cards: [rows],
    opens: [issueUrl(view, ticketLink)],
  });
}

function checkRow(ui, link, check) {
  // The theme's ansi2 is olive and close to dim in dark mode: use the PR chips' green.
  const color = check.state === "passed" ? pastelFill(ui.t, "ansi2").fg : ui.t[CHECK[check.state]];
  return ui
    .row(`check-${link.key}-${check.name}-${check.state}`, check.url)
    .child(ui.slot(ui.dot(color, 6)))
    .child(ui.fill(check.count > 1 ? `${check.name} ×${check.count}` : check.name, ui.t.muted))
    .when(check.required, (el) => el.child(ui.small("required")))
    .when(check.state !== "passed", (el) => el.child(ui.small(check.state, color)));
}

// One PR's card: the PR and what needs you, its labels, its checks (the quiet ones fold).
function prRows(view, ui, link) {
  const { t } = ui,
    prData = view.prs[link.url]?.data,
    pr = prOf(view, link),
    look = pr && prLook(t, pr);
  const out = [
    ui
      .row(`pr-${link.key}`)
      .child(ui.mark(look?.fill?.fg ?? t.dim))
      .child(
        pr?.title ? ui.fill(`#${link.number}`, t.muted) : ui.idTitle(`#${link.number}`, link.repo),
      )
      // Only the state word ("changes", not "changes, CI failed"): the lines below say the rest.
      .when(Boolean(look), (el) =>
        el.child(ui.small(look.label.split(",")[0], look.fill?.fg ?? t.dim)),
      ),
    // The title wraps under the number, like the Linear card's.
    pr?.title && ui.text(pr.title).font_medium(),
  ];
  // The top group is one link to the PR, so its lines don't link on their own: the next-step
  // bar above links to the exact comment or check.
  [...readiness(prData).filter((line) => line.text !== "Approved"), ...afterMerge(prData)].forEach(
    (line, i) => out.push(status(ui, `ready-${link.key}-${i}`, { ...line, url: null })),
  );
  const stack = stackLine(prData, [...view.vm.mine.values()], link.repo);
  if (stack)
    out.push(
      BREAK,
      property(ui, `stack-${link.key}`, {
        label: "Stacked on",
        strong: Boolean(stack.mergedBase),
        color: stack.base?.merged ? t.ansi5 : t.dim,
        key: stack.base ? `#${stack.base.number}` : stack.baseName,
        title: stack.base?.title,
        url: stack.base?.url,
      }),
    );
  out.push(BREAK);
  const labels = prData?.labels?.nodes ?? [];
  if (labels.length)
    out.push(
      h_flex()
        .flex_wrap()
        .gap(4)
        .py(AIR)
        .children(
          labels.map((label) =>
            h_flex()
              .h(LINE)
              .px(6)
              .gap(5)
              .items_center()
              .rounded(RADIUS_SM)
              .border_1()
              .border_color(t.border)
              .text_size(SMALL)
              .text_color(t.muted)
              .child(ui.dot(`#${label.color}`, 6))
              .child(label.name),
          ),
        ),
      BREAK,
    );
  const checks = checkList(prData);
  // A skipped check counts as passed on GitHub, so only a running or cancelled required one waits.
  const needs = (check) =>
    check.state === "failed" ||
    (check.required && (check.state === "running" || check.state === "cancelled"));
  out.push(...checks.filter(needs).map((check) => checkRow(ui, link, check)));
  const others = checks.filter((check) => !needs(check));
  if (!others.length) return out;
  const open = view.othersOpen.has(link.url),
    count = (list) => list.reduce((n, check) => n + check.count, 0);
  const running = count(others.filter((check) => check.state === "running"));
  out.push(
    ui
      .row(`others-${link.key}`, null, (_e, cx) => {
        cx.stop_propagation();
        if (open) view.othersOpen.delete(link.url);
        else view.othersOpen.add(link.url);
        cx.notify();
      })
      .child(ui.chevron(open))
      .child(
        ui.fill(
          `${plural(count(others), "other check")}${running ? ` · ${running} running` : ""}`,
          t.dim,
        ),
      ),
  );
  if (open) out.push(...others.map((check) => checkRow(ui, link, check)));
  return out;
}

// The PR's card, else the empty slot.
function github(view, ui, pr) {
  if (!pr) return null;
  const cards = [prRows(view, ui, pr)];
  return section(ui, "github", {
    opens: [pr.url],
    icon: ui.logo("github-logo", ui.t.dim),
    name: "GitHub",
    action: unlink(view, ui.t, "pr"),
    cards,
  });
}

// The channel's name once mods/lasso-data has it (task.slackChannels), else what the link says:
// a DM's channel id starts with D.
const slackName = (link) =>
  (shared("task.slackChannels") ?? {})[/\/archives\/([A-Z0-9]+)\//.exec(link.url)?.[1]]?.name ??
  (/\/archives\/D/.test(link.url) ? "Slack DM" : "Slack thread");

// The Slack link: one row, and a click opens it in Slack (lasso-open).
function slack(view, ui, link) {
  if (!link) return null;
  return section(ui, "slack", {
    icon: ui.logo("slack-logo", ui.t.dim),
    name: "Slack",
    action: unlink(view, ui.t, "slack"),
    cards: [
      [
        ui
          .row(`slack-${link.key}`)
          .child(ui.fill(slackName(link)))
          .child(ui.small(day(link.at))),
      ],
    ],
    opens: [link.url],
  });
}

// The conversation's motion. The first prompt stays put; the latest ones sit in a window of up
// to STEPS - 1 rows below it. A new prompt slides the window's rows up by one, as one piece:
// the oldest fades out through the window's top while the new one fades in at the bottom, and
// the prompt that was latest fades from lit to muted. A window not yet full grows by a row
// instead. A step whose text changed (Haiku's words replace yours) is wiped in from the left.
// Each change draws once in its start pose: `view.posing` asks main.js for the end pose a frame
// later, and `transition` animates the move; `view.moved` counts the moves, so each starts on
// new elements. main.js drops the rows that left once the move is done.
function stepMotion(view, steps) {
  const agent = view.agent?.address,
    was = view.stepRows?.agent === agent ? view.stepRows : null;
  if (!was) view.leaving = view.dimming = null;
  const rows = new Map();
  let entered = false;
  view.posed ??= new Set();
  for (const step of steps) {
    const key = step.at ?? step.prompt,
      old = was?.rows.get(key);
    if (!was || old?.text === step.text) rows.set(key, old ?? { text: step.text, n: 0 });
    else {
      rows.set(key, { text: step.text, n: (old?.n ?? 0) + 1, kind: old ? "sweep" : "enter" });
      entered ||= !old;
      view.posed.add(key);
      view.posing = true;
    }
  }
  if (entered) {
    const order = was.order.slice(1),
      keyOf = (step) => step.at ?? step.prompt;
    view.moved = (view.moved ?? 0) + 1;
    view.leaving = order.filter((step) => !rows.has(keyOf(step)));
    view.windowFrom = order.length;
    view.dimming = was.order.length > 1 ? keyOf(was.order.at(-1)) : null;
    view.posed.add("move");
  }
  view.stepRows = { agent, rows, order: steps };
  return (step) => {
    const key = step.at ?? step.prompt;
    return { key, ...rows.get(key), start: view.posed.has(key) };
  };
}

const MOVE = { duration: 300, easing: "ease-in-out" },
  WIPE = { duration: 420, easing: "ease-out" },
  RISE = 4; // how far a new step's text rises as it fades in

// A step's dot on the timeline: a hairline runs from the dot above to the dot below, 2 px
// short of each dot. Each row draws its own half above and below, so the line moves with it.
const DOT = 8,
  NOTCH = 2,
  HALF = ROW / 2 - DOT / 2 - NOTCH;
const hairline = (t, top) =>
  div()
    .absolute()
    .top(top)
    .left((SLOT - 1) / 2)
    .w(1)
    .h(HALF)
    .bg(t.border);
// The same half, dotted: earlier prompts are left out there. Its background hides a hairline
// under it.
const dotted = (t, top, left = 0) =>
  v_flex()
    .absolute()
    .top(top)
    .left(left + (SLOT - 1) / 2)
    .h(HALF)
    .gap(2)
    .bg(t.surface)
    .children([0, 1].map(() => div().w(1).h(2).bg(t.border)));
function timelineDot(ui, color, { first, last, gap }) {
  return div()
    .w(SLOT)
    .h(ROW)
    .flex_none()
    .relative()
    .flex()
    .items_center()
    .justify_center()
    .when(!first, (el) => el.child(hairline(ui.t, 0)))
    .when(!last, (el) => el.child((gap ? dotted : hairline)(ui.t, ROW - HALF)))
    .child(ui.dot(color, DOT));
}

// One step row: its dot, its text and its time. A click on a prompt scrolls the agent's chat
// to it and the reply below. `dim`: it was the latest, and fades from lit to muted.
function stepRow(view, ui, step, { id, first = false, last = false, gap, wipe, motion, dim }) {
  const { t } = ui,
    today = new Date().toDateString();
  const when = (ms) =>
    !ms
      ? ""
      : new Date(ms).toDateString() === today
        ? new Date(ms).toTimeString().slice(0, 5)
        : day(ms);
  const jump =
    step.prompt &&
    ((_e, cx) => {
      cx.stop_propagation();
      if (view.scrolling) return;
      view.scrolling = true;
      cx.spawn(async () => {
        await scrollToPrompt(view.agent.address, step);
        view.scrolling = false;
      });
    });
  // The lit copy on top of the muted one, fading out.
  const lit = (child) =>
    div()
      .id(`${id}-lit-${view.moved}`)
      .absolute()
      .top(0)
      .left(0)
      .size_full()
      .flex()
      .items_center()
      .opacity(dim?.start ? 1 : 0)
      .transition("opacity", MOVE)
      .child(child);
  const text = ui
    .fill(step.text, last ? t.foreground : t.muted)
    .relative()
    .when(Boolean(dim), (el) => el.child(lit(ui.fill(step.text, t.foreground))))
    .when(motion?.kind === "sweep", (el) =>
      el.child(
        div()
          .id(`wipe-${motion.key}-${motion.n}`)
          .absolute()
          .top(0)
          .h_full()
          .w(wipe)
          .bg(t.surface)
          .left(motion.start ? 0 : wipe)
          .transition("left", WIPE),
      ),
    );
  return ui
    .row(id, null, jump || null)
    .child(
      div()
        .relative()
        .flex_none()
        .child(timelineDot(ui, last ? t.foreground : t.dim, { first, last, gap }))
        .when(Boolean(dim), (el) =>
          el.child(lit(timelineDot(ui, t.foreground, { first, last, gap }))),
        ),
    )
    .child(text)
    .child(ui.small(when(step.at)));
}

// What the agent did, then the prompts that steered the chat, the latest one lit.
function conversation(view, ui) {
  const recap = view.vm.recap;
  if (!recap?.summary) return null;
  const { t } = ui;
  const steps = withLatest(recap.steps, view.vm.latest),
    motion = stepMotion(view, steps),
    // The wipe crosses the whole card, which is a touch wider than the text.
    wipe = view.listWidth ?? 320;
  const moving = view.posed.has("move"),
    leaving = view.leaving ?? [],
    // A full window means earlier prompts are left out between the first and the rest.
    gap = steps.length >= STEPS;
  const row = (step, i, { left = false } = {}) => {
    const move = left ? {} : motion(step),
      key = step.at ?? step.prompt,
      entering = move.kind === "enter";
    const built = stepRow(view, ui, step, {
      id: left ? `left-${key}` : `step-${key}`,
      first: i === 0,
      last: !left && i === steps.length - 1,
      gap: i === 0 && gap,
      wipe,
      motion: move,
      dim: !left && view.dimming === key && i !== steps.length - 1 ? { start: moving } : null,
    });
    if (!left && !entering) return built;
    // A row that leaves fades out; a new one fades in and rises into place.
    const shown = left ? moving : !move.start;
    return div()
      .id(`${left ? "out" : "in"}-${key}-${view.moved}`)
      .relative()
      .top(left || shown ? 0 : RISE)
      .opacity(shown ? 1 : 0)
      .transition("opacity", MOVE)
      .transition("top", MOVE)
      .child(built);
  };
  const [first, ...rest] = steps;
  const inWindow = [
    ...leaving.map((step) => row(step, 1, { left: true })),
    ...rest.map((step, i) => row(step, i + 1)),
  ];
  // The window: as tall as its rows. Its list starts where it was and slides up by the rows
  // that leave; a window not yet full grows to its new height instead.
  const rowsShown = moving ? (view.windowFrom ?? rest.length) : rest.length;
  const window = rest.length
    ? div()
        .id(`window-${view.moved}`)
        .flex_none()
        .mx(-HOVER)
        .px(HOVER)
        .overflow_hidden()
        .relative()
        .h(rowsShown * ROW)
        .transition("height", MOVE)
        .child(
          v_flex()
            .id(`window-list-${view.moved}-${leaving.length}`)
            .relative()
            .top(moving || !leaving.length ? 0 : -leaving.length * ROW)
            .transition("top", MOVE)
            .children(inWindow),
        )
        // The window's top half-line stays dotted while its rows slide under it.
        .when(gap, (el) => el.child(dotted(t, 0, HOVER)))
    : null;
  return section(ui, "chat", {
    icon: ui.logo("chat", t.dim),
    name: "Conversation",
    cards: [
      [
        ui.row("chat-summary").child(ui.fill(recap.summary)),
        steps.length ? BREAK : null,
        first ? row(first, 0) : null,
        window,
      ],
    ],
  });
}

function next(view, ui, pr, ticketData) {
  const prData = pr ? view.prs[pr.url]?.data : null;
  const step = nextStep({
    pr: prData,
    stack: pr && stackLine(prData, [...view.vm.mine.values()], pr.repo),
    blocks: linearLinks(ticketData).blocks,
    issueState: ticketData?.state?.name,
    reviewLabel: conf().reviewLabel ?? "",
  });
  return step && card(ui, "next", [status(ui, "next-row", step)]);
}

// The ticket's own lines already show it, its parent and its blockers.
function relatedKeys(view) {
  const d = view.issues[view.vm.ticket?.key]?.data;
  return new Set([
    view.vm.ticket?.key,
    d?.parent?.identifier,
    ...linearLinks(d).blocks.map((block) => block.key),
  ]);
}

function more(view, ui) {
  const related = relatedKeys(view),
    list = view.vm.more.filter((link) => !related.has(link.key));
  if (!list.length) return null;
  return section(ui, "more", {
    icon: ui.chevron(view.open),
    name: "More from the task",
    meta: String(list.length),
    onClick: (_e, cx) => {
      view.open = !view.open;
      localStorage.setItem("open", JSON.stringify(view.open));
      cx.notify();
    },
    cards: view.open ? [list.map((link) => linkRow(view, ui, link))] : [],
  });
}

// Always in this order, so the panel never jumps around; what is not linked yet comes after.
function sections(view, ui) {
  const { ticket, pr, slack: slackLink } = view.vm;
  const ticketData = ticket ? view.issues[ticket.key]?.data : null;
  return [
    next(view, ui, pr, ticketData),
    ...(view.agent
      ? [
          linear(view, ui, ticket),
          github(view, ui, pr),
          slack(view, ui, slackLink),
          addLinks(view, ui),
        ]
      : []),
    more(view, ui),
    conversation(view, ui),
  ].filter(Boolean);
}

export function panel(view, t) {
  const ui = kit(t),
    parts = sections(view, ui);
  const empty = !view.agent
    ? "Focus an agent to see what it works on"
    : view.busy
      ? "Reading the transcript…"
      : "No linked work";
  return v_flex()
    .id("context")
    .size_full()
    .min_h(0)
    .rounded(RADIUS)
    .overflow_hidden()
    .bg(t.background)
    .border_1()
    .border_color(t.border)
    .text_color(t.foreground)
    .text_size(TEXT)
    .child(
      h_flex()
        .h(42)
        .flex_none()
        .px(EDGE)
        .gap(GAP)
        .items_center()
        .border_b(1)
        .border_color(t.border)
        .child(div().flex_1().font_semibold().child("Context"))
        .when(Boolean(view.demo), (el) =>
          el.child(div().text_size(SMALL).text_color(t.dim).child(view.demo)),
        ),
    )
    .child(
      v_flex()
        .id("context-list")
        .on_size_change((size) => (view.listWidth = size.width))
        .flex_1()
        .min_h(0)
        .overflow_y_scrollbar()
        .p(EDGE)
        .gap(SECTION)
        .children(parts)
        .when(!parts.length, (el) =>
          el.child(div().text_size(SMALL).text_color(t.dim).child(empty)),
        ),
    )
    .children(tourVeil(t, "panel"));
}
