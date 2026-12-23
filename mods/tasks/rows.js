// How the Agents list draws an agent's row, a sub-agent's row and a group's header.
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { run } from "herdr";
import { RANK, childLabel } from "./work.js";
import { spaceCard, statusIcon, icon } from "./look.js";
import {
  solid,
  fadeText,
  fades,
  tintOf,
  workingTitle,
  repoAlias,
  AGENT_ROW,
  repoSpace,
  openKindMenu,
  statusMark,
  prChip,
  ticketChip,
} from "./lib/shared.js";

// A pin keeps an agent at the top of the list, whatever its kind.
const PIN_SVG = "mods/workspace-chrome/pin.svg";
// The narrowest sidebar whose rows show both chips. Just under DEFAULT_SIDEBAR_WIDTH.
const BOTH_CHIPS = 260;

// A pinned row's pin: always shown, so you see why the row is on top. A click unpins.
const unpinButton = (t, agent) =>
  div()
    .id(`unpin-${agent.address}`)
    .flex_none()
    .p(2)
    .rounded(4)
    .text_color(t.dim)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .tooltip("Unpin")
    .on_click((_e, cx) => {
      cx.stop_propagation();
      run("terminal.pin", { terminal: agent.address, pinned: false });
    })
    .child(svg(PIN_SVG).size(11));

// The ticket and PR chips that Settings > Look leaves on, or null. The title keeps its room: a
// sidebar too narrow for both shows the PR.
export function chips(t, ticket, pr, { linear, github, width }) {
  const showPr = Boolean(github && pr);
  const showTicket = Boolean(linear && ticket) && (!showPr || width >= BOTH_CHIPS);
  if (!showPr && !showTicket) return null;
  return h_flex()
    .flex_none()
    .gap(4)
    .when(showTicket, (el) => el.child(ticketChip(t, ticket)))
    .when(showPr, (el) => el.child(prChip(t, pr)));
}

function railRow(view, agent, t, pic, tip, selected, tint) {
  return h_flex()
    .id(`ag-${agent.address}`)
    .h(AGENT_ROW)
    .mx(8)
    .flex_none()
    .items_center()
    .justify_center()
    .gap(6)
    .rounded(8)
    .when(selected, (el) => el.bg(t.selected))
    .hover((s) => s.bg(t.hover))
    .tooltip(tip)
    .on_click(() => run("pane.focus", { pane: agent.pane }))
    .child(statusIcon(t, agent.address, agent.status, agent.focused, pic, tint, view.redrawIn));
}

export function agentRow(
  view,
  t,
  agent,
  subs,
  { more, collapsed, byPriority, state, label, fold },
) {
  // An agent on another machine (`vps/t7`) says which.
  const machine = agent.address.includes("/") ? agent.address.split("/")[0] : null;
  const pic = icon(agent.program, t.foreground);
  const tint = tintOf(t, view.paneOf.get(agent.address)?.cwd, agent.space);
  const spaceName = state.spaceName(agent) || label(agent);
  if (collapsed) return railRow(view, agent, t, pic, spaceName, agent.focused, tint);
  const selected = agent.focused;

  // Without a space header above it (priority, by kind, pinned), the row names its space.
  const noHeader = byPriority || state.byKind || agent.pinned;
  const repo = state.repoName(agent);
  const card =
    noHeader && more
      ? spaceCard(t, repoSpace(state.allSpaces, repo, agent.space), repo, repoAlias(repo))
      : null;
  const ownLabel = /^\d+$/.test(label(agent)) ? agent.program?.name || label(agent) : label(agent);
  const text = card ? more : noHeader ? spaceName : (more ?? ownLabel);

  // A repo's space keeps all its agents lit, in any worktree.
  const dimmed =
    Boolean(state.hovered) &&
    agent.space !== state.hoverSpace &&
    repoSpace(state.allSpaces, repo) !== state.hoverSpace;
  // A painted fade can't be dimmed, so the fade needs the color the row really shows.
  let rowBg = view.hovered === agent.address ? solid(t.hover, t.chrome) : solid(t.chrome, t.chrome);
  const working = agent.status === "working";
  if (selected) rowBg = solid(t.selected, rowBg);
  if (dimmed) rowBg = solid(rowBg + "59", t.chrome);

  const links = chips(
    t,
    view.tickets.get(agent.address),
    state.kindAt(agent.tab).pr,
    state.chipOptions,
  );
  const idle = agent.status === "idle" && !agent.focused;
  const toggleFold = (_e, cx) => {
    cx.stop_propagation();
    if (view.folded.has(agent.address)) view.folded.delete(agent.address);
    else view.folded.add(agent.address);
    cx.notify();
  };
  return h_flex()
    .id(`ag-${agent.address}`)
    .relative()
    .opacity(dimmed ? 0.35 : 1)
    .transition("opacity", 160)
    .px(8)
    .h(AGENT_ROW)
    .flex_none()
    .rounded(8)
    .items_center()
    .gap(9)
    .child(
      div()
        .id(`ag-sel-${agent.address}`)
        .absolute()
        .top(0)
        .left(0)
        .size_full()
        .rounded(8)
        .bg(t.selected)
        .opacity(selected ? 1 : 0)
        .transition("opacity", 180),
    )
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .on_hover((over, cx) => {
      if (over) view.hovered = agent.address;
      else if (view.hovered === agent.address) view.hovered = null;
      // A redraw rebuilds the whole list, and hover only changes the color of this row's fade.
      if (fades(view, `ag-${agent.address}`)) cx.notify();
    })
    .on_click(() => run("pane.focus", { pane: agent.pane }))
    .on_mouse_down("right", (_e, cx) => {
      cx.stop_propagation();
      openKindMenu(agent.tab, { pin: { terminal: agent.address, pinned: agent.pinned } });
    })
    .child(
      div()
        .id(`agent-fold-${agent.address}`)
        .when(subs.length > 0, (el) => el.on_click(toggleFold))
        .child(statusIcon(t, agent.address, agent.status, agent.focused, pic, tint, view.redrawIn)),
    )
    .child(
      div()
        .id(`ag-title-${agent.address}`)
        .flex_1()
        .min_w(0)
        .flex()
        .items_center()
        .gap(7)
        .text_color(idle ? t.muted : t.foreground)
        .when(Boolean(card), (el) => el.child(card))
        .child(
          fadeText(
            working ? workingTitle(agent.address, text, t, tint) : text,
            rowBg,
            `ag-${agent.address}`,
            view,
          ),
        ),
    )
    .when(Boolean(machine), (el) =>
      el.child(div().flex_none().text_size(10).text_color(t.dim).child(machine)),
    )
    .when(subs.length > 0, (el) => el.child(fold(agent, subs)))
    .when(Boolean(links), (el) => el.child(links))
    .when(Boolean(agent.pinned), (el) => el.child(unpinButton(t, agent)));
}

// `sub` is the stock { terminal, status, lines: tree lines }, plus `kids`: its own sub-agents.
// `listed`: the agents with a pane (address → status). The others can only be peeked at.
export function subRow(view, t, sub, { shown, fold, listed, state }) {
  const kid = sub.terminal;
  const pane = view.paneOf?.get(kid.address);
  const status = sub.status ?? "idle";
  const selected = kid.address === shown;
  const own = childLabel(kid, pane, view.prs ?? []);
  const links = chips(t, view.tickets.get(kid.address), own.pr, state.chipOptions);
  return h_flex()
    .id(`sub-${kid.address}`)
    .pl(39)
    .pr(8)
    .rounded(8)
    .h(AGENT_ROW)
    .flex_none()
    .gap(0)
    .items_center()
    .text_size(12.5)
    .when(selected, (el) => el.bg(t.raised))
    .hover((s) => s.bg(t.hover))
    .on_click(() =>
      listed.has(kid.address)
        ? run("agent.focus", { terminal: kid.address })
        : run("terminal.peek", { terminal: kid.address }),
    )
    .children(
      sub.lines.map((line) =>
        div()
          .self_start()
          .mt(-4)
          .w(9)
          .h(20)
          .mr(4)
          .flex_none()
          .when(Boolean(line), (el) => el.border_l(1.5).border_color(t.input))
          .when(line === "└" || line === "├", (el) => el.border_b(1.5).rounded_bl(6)),
      ),
    )
    .child(
      div()
        .mr(8)
        .child(
          statusIcon(
            t,
            kid.address,
            status,
            selected,
            icon(kid.program, t.foreground),
            tintOf(t, pane?.cwd),
            view.redrawIn,
          ),
        ),
    )
    .child(
      div()
        .flex_1()
        .truncate()
        .text_color(selected ? t.foreground : t.muted)
        .tooltip(kid.name || kid.address)
        .child(own.text || kid.name || kid.template || kid.program?.name || kid.address),
    )
    .when(sub.kids.length > 0, (el) => el.child(fold(kid, sub.kids)))
    .when(Boolean(links), (el) => el.child(links.mx(6)));
}

// The fold chevron of a row with sub-agents; folded, the count too, colored by the most urgent one.
export const foldButton = (view, t) => (agent, subs) => {
  const top = subs.reduce(
    (most, sub) => ((RANK[sub.status] ?? 0) > (RANK[most] ?? 0) ? sub.status : most),
    null,
  );
  const open = !view.folded.has(agent.address);
  return div()
    .id(`fold-${agent.address}`)
    .h(18)
    .px(3)
    .gap(3)
    .flex()
    .items_center()
    .rounded(4)
    .text_size(11)
    .text_color(open ? t.dim : (t[top] ?? t.dim))
    .cursor_pointer()
    .hover((s) => s.bg(t.hover).text_color(t.foreground))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      if (open) view.folded.add(agent.address);
      else view.folded.delete(agent.address);
      cx.notify();
    })
    .child(
      svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`)
        .size(11)
        .flex_none(),
    )
    .when(!open, (el) => el.child(String(subs.length)));
};

// A group's header; it folds the group. Folded, it says how many and the most urgent state.
export function groupHeader(view, t, group, { byPriority, byKind }) {
  const open = !view.folded.has(group.id);
  const top = group.members.reduce(
    (most, agent) => ((RANK[agent.status] ?? 0) > (RANK[most] ?? 0) ? agent.status : most),
    null,
  );
  return h_flex()
    .id(group.id)
    .px(8)
    .pt(12)
    .h(34)
    .flex_none()
    .gap(6)
    .items_center()
    .text_size(11)
    .font_medium()
    .cursor_pointer()
    .hover((s) => s.text_color(t.foreground))
    .on_click((_e, cx) => {
      if (open) view.folded.add(group.id);
      else view.folded.delete(group.id);
      cx.notify();
    })
    .when(group.id === "pinned", (el) =>
      el.child(svg(PIN_SVG).size(11).flex_none().text_color(t.dim)),
    )
    .child(
      div()
        .truncate()
        .text_color(t[group.status] ?? t[group.color] ?? t.dim)
        .child(group.label),
    )
    .when(byPriority || byKind || !open, (el) =>
      el.child(div().text_color(t.dim).child(String(group.members.length))),
    )
    .child(div().flex_1())
    .when(!open, (el) =>
      el
        .when(!byPriority && top && top !== "idle", (el) => el.child(statusMark(t, top, "group")))
        .child(
          svg("mods/workspace-chrome/chevron-right.svg").size(11).flex_none().text_color(t.dim),
        ),
    );
}
