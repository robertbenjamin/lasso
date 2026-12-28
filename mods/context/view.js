import { div, svg } from "gpui-kit";
import { shared } from "herdr";
import { v_flex, h_flex, Input } from "gpui-base";
import {
  reviewSummary,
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
  RADIUS_SM,
  TEXT,
  SMALL,
  tourVeil,
  tourStack,
  fadeText,
  sectionAction,
  cardKit,
  card,
  section,
  BREAK,
  SLOT,
  CONTROL,
  PAD,
  STEPS,
  solid,
  reviewPrs,
  issueUrl,
} from "./lib/shared.js";

// The label column of every card: one width, so values line up across cards and nothing moves
// when a row comes or goes. The labels are short words that fit it.
const LABEL = 50;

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

// The shared kit, with this mod's logos.
const kit = (t) => ({
  ...cardKit(t),
  logo: (file, color = t.muted) => svg(`mods/context/${file}.svg`).size(SLOT).text_color(color),
});

// The card a title fades in lights up on hover, so its fade must know (lib/fade-text.js).
const cardBg = (view, t, id) => solid(view.hoverCard === id ? t.hover : t.surface, t.surface);
const hoverCard = (view, id) => (over, cx) => {
  if (over) view.hoverCard = id;
  else if (view.hoverCard === id) view.hoverCard = null;
  cx.notify();
};

// "Blocked by  ●  ABC-4398  Drop the FK": the label column fits the longest label and no
// more, so values line up close to it. An open blocker's label is lit.
// `color` null: no dot, the value starts where a dot would be.
function property(ui, id, { label, strong, color, key, title, url, value, tooltip }) {
  return ui
    .row(id, url)
    .when(Boolean(tooltip), (el) => el.tooltip(tooltip))
    .child(
      div()
        .w(LABEL)
        .flex_none()
        .whitespace_nowrap()
        .text_size(SMALL)
        .text_color(strong ? ui.t[TONE.act] : ui.t.dim)
        .child(label),
    )
    .when(color !== null, (el) => el.child(ui.slot(ui.dot(color, 6))))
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
  const prData = view.prs[link.url.toLowerCase()];
  if (!prData) return view.vm.mine.get(link.url.toLowerCase()) ?? null;
  return {
    title: prData.title,
    merged: prData.state === "MERGED",
    closed: prData.state === "CLOSED",
    draft: prData.isDraft,
    review: prData.reviewDecision,
    ci: prData.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state ?? null,
  };
}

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
  const url = link.kind === "issue" ? issueUrl(link, view.issues) : link.url;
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

// The ticket in three rows, whatever it links to: its ID and state (and "Blocked" while an open
// ticket blocks it), its title on one line, and its parent, else its project. Linear has the rest.
function linear(view, ui, ticketLink) {
  if (!ticketLink) return null;
  const { t } = ui,
    d = view.issues[ticketLink.key]?.data;
  const blockers = linearLinks(d).blocks.filter((block) => block.blocked && !block.done);
  const head = ui
    .row("issue")
    .child(ui.mark(d?.state?.color))
    .child(div().flex_none().text_color(t.muted).child(ticketLink.key))
    .child(ui.fill(d?.state?.name ?? "", t.dim))
    .when(blockers.length > 0, (el) =>
      el.child(
        div()
          .id("issue-blocked")
          .flex_none()
          .text_size(SMALL)
          .text_color(t[TONE.act])
          .tooltip(
            `Blocked by ${blockers.map((block) => `${block.key} (${block.state?.name ?? "open"})`).join(", ")}`,
          )
          .child("Blocked"),
      ),
    );
  const title =
    d &&
    ui.row("issue-title").child(fadeText(d.title, cardBg(view, t, "linear"), "issue-title", view));
  const related = d?.parent
    ? property(ui, "parent", {
        label: "Parent",
        color: d.parent.state?.color,
        key: d.parent.identifier,
        title: d.parent.title,
        url: d.parent.url,
      })
    : d?.project &&
      property(ui, "project", { label: "Project", key: d.project.name, url: d.project.url });
  return section(ui, "linear", {
    icon: ui.logo("linear-logo"),
    name: "Linear",
    action: unlink(view, t, "ticket"),
    onHover: hoverCard(view, "linear"),
    cards: [[head, title, related && BREAK, related]],
    opens: [issueUrl(ticketLink, view.issues)],
  });
}

// The PR in rows that never grow with what it has: its number and state, its title on one line,
// then one row each for its review (or, merged, its deploy), its checks, its labels and the PR
// it is stacked on, when it has them. The next step above links to the exact comment or check.
function prRows(view, ui, link) {
  const { t } = ui,
    prData = view.prs[link.url.toLowerCase()],
    pr = prOf(view, link),
    look = pr && prLook(t, pr);
  const out = [
    ui
      .row(`pr-${link.key}`)
      .child(ui.mark(look?.fill?.fg ?? t.dim))
      .child(div().flex_none().text_color(t.muted).child(`#${link.number}`))
      .child(ui.fill(look ? look.label.split(",")[0] : link.repo, t.dim))
      // Someone else's PR says whose it is; yours says nothing.
      .when(prData?.viewerDidAuthor === false && Boolean(prData?.author?.login), (el) =>
        el.child(ui.small(`by ${prData.author.login}`)),
      ),
    pr?.title &&
      ui
        .row(`pr-title-${link.key}`)
        .child(fadeText(pr.title, cardBg(view, t, "github"), `pr-title-${link.key}`, view)),
    BREAK,
  ];
  const facts = []; // the rows under the title, with their labels in one column
  // Review: the state, and on the right the most urgent extra; the hover has every line with
  // its names. Merged: where its release and deploy stand.
  // A PR you were asked to review, or reviewed (your PR list's reviews).
  const asked = reviewPrs().some((pr) => pr.url.toLowerCase() === link.url.toLowerCase()),
    review = reviewSummary(prData, asked && !prData?.viewerLatestReview),
    deploy = afterMerge(prData)[0];
  if (review)
    facts.push({
      id: `review-${link.key}`,
      label: "Review",
      color: t[TONE[review.state.tone]],
      strong: review.state.tone === "act",
      tooltip: review.all,
      url: review.url,
      value: h_flex()
        .flex_1()
        .min_w(0)
        .gap(GAP)
        .items_center()
        .child(ui.fill(review.state.text, t.foreground))
        .when(Boolean(review.extra), (el) =>
          el.child(ui.small(review.extra.text, t[TONE[review.extra.tone]])),
        ),
    });
  else if (deploy)
    facts.push({
      id: `deploy-${link.key}`,
      label: "Deploy",
      color: t[TONE[deploy.tone]],
      strong: deploy.tone === "act",
      url: deploy.url,
      value: ui.fill(deploy.text, t.foreground),
    });
  const checks = checkList(prData);
  if (checks.length) {
    const count = (state) =>
      checks.filter((check) => check.state === state).reduce((n, check) => n + check.count, 0);
    const failed = count("failed"),
      running = count("running"),
      passed = count("passed") + count("skipped"),
      cancelled = count("cancelled");
    const names = (state) =>
      checks.filter((check) => check.state === state).map((check) => check.name);
    const parts = [
      failed && `${failed} failing`,
      running && `${running} running`,
      passed && `${passed} passed`,
      cancelled && `${cancelled} cancelled`,
    ].filter(Boolean);
    facts.push({
      id: `checks-${link.key}`,
      label: "Checks",
      // The theme's ansi2 is olive and close to dim in dark mode: use the PR chips' green.
      color: failed ? t[CHECK.failed] : running ? t.dim : pastelFill(t, "ansi2").fg,
      strong: failed > 0,
      value: ui.fill(parts.join(" · "), failed ? t.foreground : t.muted),
      tooltip:
        [
          names("failed").length && `Failing: ${names("failed").join(", ")}`,
          names("running").length && `Running: ${names("running").join(", ")}`,
        ]
          .filter(Boolean)
          .join("\n") || null,
      url: checks.find((check) => check.state === "failed")?.url,
    });
  }
  const labels = prData?.labels?.nodes ?? [];
  if (labels.length) {
    const shown = labels.slice(0, 3);
    facts.push({
      id: `labels-${link.key}`,
      label: "Labels",
      color: null,
      tooltip: labels.length > shown.length ? labels.map((label) => label.name).join(", ") : null,
      value: h_flex()
        .flex_1()
        .min_w(0)
        .gap(4)
        .overflow_hidden()
        .children(
          shown.map((label) =>
            h_flex()
              .h(LINE)
              .px(6)
              .gap(5)
              .flex_none()
              .items_center()
              .rounded(RADIUS_SM)
              .border_1()
              .border_color(t.border)
              .text_size(SMALL)
              .text_color(t.muted)
              .child(ui.dot(`#${label.color}`, 6))
              .child(label.name),
          ),
        )
        .when(labels.length > shown.length, (el) =>
          el.child(ui.small(`+${labels.length - shown.length}`)),
        ),
    });
  }
  const stack = stackLine(prData, [...view.vm.mine.values()], link.repo);
  if (stack)
    facts.push({
      id: `stack-${link.key}`,
      label: "Stack",
      strong: Boolean(stack.mergedBase),
      color: stack.base?.merged ? t.ansi5 : t.dim,
      key: stack.base ? `#${stack.base.number}` : stack.baseName,
      title: stack.base?.title,
      url: stack.base?.url,
    });
  return [...out, ...facts.map((fact) => property(ui, fact.id, fact))];
}

// The PR's card, else the empty slot.
function github(view, ui, pr) {
  if (!pr) return null;
  // A Linear review link, until bin/herdr-link has its PR. An unlink now would lose to that link.
  const finding = pr.kind === "review";
  const cards = [
    finding ? [ui.row("pr-review").child(ui.small("Finding the PR…"))] : prRows(view, ui, pr),
  ];
  return section(ui, "github", {
    opens: [pr.url],
    icon: ui.logo("github-logo", ui.t.dim),
    name: "GitHub",
    action: finding ? null : unlink(view, ui.t, "pr"),
    onHover: hoverCard(view, "github"),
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

// The conversation's motion, the way a list moves on a Mac: each step row has its place, and
// glides to a new one when steps come or go; a step that goes fades out where it was, a new
// one fades in where it lands, and the prompt that was the latest fades from lit to muted. The
// card's height follows the number of rows. A step whose text changed (Haiku's words replace
// yours) is wiped in from the left. The steps come from two places (your latest prompt at once,
// Haiku's pick of the key steps later), so any row can come or go, not only the oldest.
// A new or leaving row draws once in its start pose: `view.posing` asks main.js for the end pose
// a frame later, and `transition` animates the move. main.js drops the rows that left once the
// move is done.
export function stepMotion(view, steps) {
  const agent = view.agent?.address,
    was = view.stepRows?.agent === agent ? view.stepRows : null,
    keyOf = (step) => step.at ?? step.prompt;
  if (!was) view.leaving = view.dimming = null;
  const rows = new Map();
  let entered = false;
  view.posed ??= new Set();
  for (const step of steps) {
    const key = keyOf(step),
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
    view.moved = (view.moved ?? 0) + 1;
    view.leaving = was.order
      .map((step, i) => ({ step, i, last: i === was.order.length - 1 }))
      .filter(({ step }) => !rows.has(keyOf(step)));
    for (const { step } of view.leaving) view.posed.add(`leave:${keyOf(step)}`);
    const lastKey = was.order.length ? keyOf(was.order.at(-1)) : null;
    view.dimming = rows.has(lastKey) ? lastKey : null;
    view.posed.add("move");
  }
  view.stepRows = { agent, rows, order: steps };
  return (step) => {
    const key = keyOf(step);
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
// `pulse`: the agent works on this step's prompt, so its dot breathes, slow and shallow. A
// stable id keeps the breath going through redraws.
function timelineDot(ui, color, { first, last, gap, pulse }) {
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
    .child(
      ui
        .dot(color, DOT)
        .when(Boolean(pulse), (el) =>
          el
            .id(`pulse-${pulse}`)
            .loop("opacity", { from: 0.55, to: 1, period: 3000, easing: "ease-in-out" }),
        ),
    );
}

// One step row: its dot, its text and its time. A click on a prompt scrolls the agent's chat
// to it and the reply below. `dim`: it was the latest, and fades from lit to muted. `pulse`:
// the agent works on its prompt (its key, for the breath's id).
function stepRow(
  view,
  ui,
  step,
  { id, first = false, last = false, gap, wipe, motion, dim, pulse },
) {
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
        .child(timelineDot(ui, last ? t.foreground : t.dim, { first, last, gap, pulse }))
        .when(Boolean(dim), (el) =>
          el.child(lit(timelineDot(ui, t.foreground, { first, last, gap }))),
        ),
    )
    .child(text)
    .child(ui.small(when(step.at)));
}

// The summary line: a new one fades in over the old one, which fades out.
function summaryMotion(view, text) {
  const agent = view.agent?.address,
    was = view.summary;
  view.posed ??= new Set();
  if (!was || was.agent !== agent) view.summary = { agent, text, n: 0, old: null };
  else if (was.text !== text) {
    view.summary = { agent, text, n: was.n + 1, old: was.text };
    view.posed.add("summary");
    view.posing = true;
  }
  return { ...view.summary, start: view.posed.has("summary") };
}

function summaryRow(view, ui, text) {
  const { n, old, start } = summaryMotion(view, text);
  const layer = (id, child, shown) =>
    div()
      .id(id)
      .opacity(shown ? 1 : 0)
      .transition("opacity", MOVE)
      .child(child);
  return ui.row("chat-summary").child(
    div()
      .flex_1()
      .min_w(0)
      .relative()
      .child(layer(`summary-${n}`, ui.fill(text), !start))
      .when(Boolean(old), (el) =>
        el.child(
          layer(`summary-old-${n}`, ui.fill(old), start).absolute().top(0).left(0).size_full(),
        ),
      ),
  );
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
    // Five rows: earlier prompts are left out between the first and the rest.
    gap = steps.length >= STEPS;
  // A row at its place in the timeline.
  const placed = (id, i, row) =>
    div()
      .id(id)
      .absolute()
      .left(0)
      .w_full()
      .top(i * ROW)
      .transition("top", MOVE)
      .child(row);
  const rows = steps.map((step, i) => {
    const move = motion(step),
      last = i === steps.length - 1;
    const row = stepRow(view, ui, step, {
      id: `step-${move.key}`,
      first: i === 0,
      last,
      gap: i === 0 && gap,
      wipe,
      motion: move,
      dim: view.dimming === move.key && !last ? { start: moving } : null,
      pulse: last && view.agent?.status === "working" && move.key,
    });
    const shown = move.kind !== "enter" || !move.start;
    return placed(
      `at-${move.key}`,
      i,
      div()
        .id(`in-${move.key}-${move.n}`)
        .relative()
        .top(shown ? 0 : RISE)
        .opacity(shown ? 1 : 0)
        .transition("top", MOVE)
        .transition("opacity", MOVE)
        .child(row),
    );
  });
  // The steps that went, fading out where they were.
  for (const { step, i, last } of view.leaving ?? []) {
    const key = step.at ?? step.prompt;
    rows.unshift(
      placed(
        `left-${key}`,
        i,
        div()
          .id(`out-${key}-${view.moved}`)
          .opacity(view.posed.has(`leave:${key}`) ? 1 : 0)
          .transition("opacity", MOVE)
          .child(stepRow(view, ui, step, { id: `gone-${key}`, first: i === 0, last, wipe })),
      ),
    );
  }
  const timeline = steps.length
    ? div()
        .id("timeline")
        .relative()
        .flex_none()
        .h(steps.length * ROW)
        .transition("height", MOVE)
        .children(rows)
        // The half-line under the first row's dotted one, dotted too, over whatever row is there.
        .when(gap, (el) => el.child(dotted(t, ROW)))
    : null;
  return section(ui, "chat", {
    icon: ui.logo("chat", t.dim),
    name: "Conversation",
    cards: [[summaryRow(view, ui, recap.summary), steps.length ? BREAK : null, timeline]],
  });
}

function next(view, ui, pr, ticketData) {
  const prData = pr ? view.prs[pr.url.toLowerCase()] : null;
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
// The panel's sections, as [{ key, el }]: the keys name them for the tour's sparkle.
function sections(view, ui) {
  const { ticket, pr, slack: slackLink } = view.vm;
  const ticketData = ticket ? view.issues[ticket.key]?.data : null;
  return [
    ["next", next(view, ui, pr, ticketData)],
    ...(view.agent
      ? [
          ["linear", linear(view, ui, ticket)],
          ["github", github(view, ui, pr)],
          ["slack", slack(view, ui, slackLink)],
          ["add", addLinks(view, ui)],
        ]
      : []),
    ["more", more(view, ui)],
    ["chat", conversation(view, ui)],
  ]
    .filter(([, el]) => el)
    .map(([key, el]) => ({ key, el }));
}

// The panel's header row and the list's padding: where the sections start.
const HEADER = 42;

export function panel(view, t) {
  const ui = kit(t),
    parts = sections(view, ui);
  const empty = !view.agent
    ? "Focus an agent to see what it works on"
    : view.busy
      ? "Reading the transcript…"
      : "No linked work";
  // No frame: the panel is a part of the layout's sheet, like Herdr's Files and Changes.
  return v_flex()
    .id("context")
    .size_full()
    .min_h(0)
    .overflow_hidden()
    .text_color(t.foreground)
    .text_size(TEXT)
    .child(
      h_flex()
        .h(HEADER)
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
        .when(Boolean(view.listScroll), (el) => el.track_scroll(view.listScroll))
        .p(EDGE)
        .gap(SECTION)
        .children(
          tourStack("context", parts, {
            gap: SECTION,
            top: HEADER + EDGE,
            scroll: view.listScroll,
          }),
        )
        .when(!parts.length, (el) =>
          el.child(div().text_size(SMALL).text_color(t.dim).child(empty)),
        ),
    )
    .children(tourVeil(t, "panel"));
}
