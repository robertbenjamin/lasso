// lasso's additions to the Agents list of the stock `sheet-side` mod, called from one-line hooks
// in agents.js and main.js (L.*). `view` is the stock AgentList: lasso keeps its own state on it.
// The rows are drawn in rows.js, ordered in order.js, and the menus are pick-menu.js.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import {
  run,
  focused,
  layout,
  layoutOptions,
  openOverlay,
  nextCommand,
  panes,
  spaces,
  terminals,
  shared,
  setShared,
} from "herdr";
import {
  RANK,
  setKind,
  carryKinds,
  kindOf,
  context,
  childLabel,
  spaceLabel,
  openSubs,
  holdDone,
} from "./work.js";
import { listRows } from "./tour.js";
import { shortTitle } from "./titles.js";
import { forget } from "./look.js";
import { sortOf, byKind } from "./order.js";
import { withSetup, watchSetup } from "./setup.js";
import { menuPage } from "./pick-menu.js";
import { agentRow, subRow, foldButton, groupHeader } from "./rows.js";
import { toggleSidebar, findNode, SIDEBAR, DEFAULT_SIDEBAR_WIDTH } from "./sidebar.js";
import {
  keepConfFresh,
  leadPanes,
  tourVeil,
  toggleSection,
  sectionHeader,
  sectionAction,
  SECTION_HEADER,
  repoOf,
  KINDS,
  AUTO,
} from "./lib/shared.js";
export { heldStatus } from "./work.js";
export { byKind, holdStill } from "./order.js";
export { initMenu } from "./pick-menu.js";

const SECTION = { 4: "Needs you", 3: "Done", 2: "Working", 1: "Idle" };
const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };

function togglePin(address) {
  const agent = address && terminals().find((x) => x.address === address);
  if (agent) run("terminal.pin", { terminal: address, pinned: !agent.labels?.["herdr.pinned"] });
}

function cycleKind(tab) {
  const { kind, manual } = kindOf(tab, context().info);
  setKind(tab, manual ? (KINDS[KINDS.indexOf(kind) + 1]?.id ?? AUTO.id) : KINDS[0].id);
}

// Only the Agents list listens for the commands, so none acts twice.
export function initAgents(view, cx) {
  keepConfFresh(cx);
  carryKinds();
  // shortcut: the ages the clone of Herdr's old `agents` mod kept, drop it a release later.
  if (!localStorage.getItem("agents.changed"))
    try {
      Object.assign(view.changed, JSON.parse(localStorage.getItem("changed") ?? "{}"));
    } catch {}
  // For the tour's sparkle: it finds a row in a scrolled list (listRows).
  view.listScroll = ScrollHandle.new();
  watchSetup(cx);
  cx.spawn(async () => {
    for (;;) {
      const command = await nextCommand();
      if (command === "cycle") cycleKind(focused()?.tab);
      if (command === "pin") togglePin(focused()?.agent);
      if (command === "spaces") toggleSection("spaces");
      if (command === "agents") toggleSection("agents");
    }
  });
}

// The agents to list. A done agent you look at is remembered here (holdDone).
export function incoming(view, list) {
  const all = withSetup(list);
  holdDone(view, all);
  return all;
}

// Called first in every render, with the mod's own view. Null: draw the list.
export function page(view, t, cx) {
  if (view.agents) view.agents.redrawIn = (ms) => cx.timer.after(ms, (cx) => cx.notify());
  return menuPage(view, t);
}

// Read once per render: each host read copies a whole list.
export function renderState(view) {
  const paneList = panes();
  const { info, prs, tickets } = context(paneList);
  view.prs = prs;
  view.tickets = tickets;
  view.paneOf = new Map(paneList.filter((p) => p.terminal).map((p) => [p.terminal, p]));
  const cwdOf = (agent) => view.paneOf.get(agent.address)?.cwd;
  const kindAt = (tab) => kindOf(tab, info);
  const allSpaces = spaces();
  const hoverSpace = shared("space.hover") ?? null;
  const options = layoutOptions();
  return {
    info,
    paneList,
    allSpaces,
    kindAt,
    hoverSpace,
    hovered: hoverSpace ? allSpaces.find((s) => s.id === hoverSpace) : null,
    byKind: byKind(),
    // On unless turned off: your own copy of the layout may not have these options.
    chipOptions: {
      linear: options.linear_chips !== false,
      github: options.github_chips !== false,
      width: findNode(layout(), SIDEBAR.id)?.size?.px ?? DEFAULT_SIDEBAR_WIDTH,
    },
    order: (x, y) => KINDS.indexOf(kindAt(x.tab).kind) - KINDS.indexOf(kindAt(y.tab).kind),
    repoName: (agent) => repoOf(agent.space_name, cwdOf(agent)),
    spaceName: (agent) => spaceLabel(agent.space_name, cwdOf(agent)),
  };
}

const watchList = (view, el) =>
  el
    .track_scroll(view.listScroll)
    .on_mouse_move((e) => {
      view.listBounds = e.bounds;
    })
    .on_hover((over, cx) => {
      if (!over) cx.timer.after(120, (cx) => cx.notify());
    });

const publish = (key, value) => {
  if (JSON.stringify(value) !== JSON.stringify(shared(key) ?? {})) setShared(key, value);
};

// Each row's label, into `into`. Also publishes the short titles for the tab bar and pane
// headers (tasks-tabs, tasks-pane).
function labels(view, state, list, tabCounts, allTerminals, into) {
  const leads = leadPanes(state.paneList);
  const tabs = spaces().flatMap((s) => s.tabs);
  const tabById = new Map(tabs.map((tab) => [tab.id, tab]));
  const tabLabels = new Map(
    tabs.map((tab) => [tab.id, shortTitle(tab, leads.get(tab.id), state.info.get(tab.id))]),
  );
  publish("sidebar.short", Object.fromEntries([...tabLabels].filter(([id]) => leads.has(id))));
  const liveKids = allTerminals.filter((k) => k.parent && k.state === "live");
  publish(
    "sidebar.child",
    Object.fromEntries(
      liveKids.map((k) => [
        k.address,
        childLabel(k, view.paneOf.get(k.address), view.prs).text || k.name || "",
      ]),
    ),
  );

  // A tab's name and summary are about its lead agent, so others in the tab show their own.
  const ownTitle = (agent) =>
    shortTitle(
      { ...tabById.get(agent.tab), named: false },
      view.paneOf.get(agent.address) ?? agent,
      { branch: state.info.get(agent.tab)?.branch },
    );
  for (const agent of list) {
    const sharesTab = tabCounts.get(agent.tab) > 1 && tabById.has(agent.tab);
    const label = agent.setup
      ? "waiting on setup"
      : sharesTab
        ? ownTitle(agent)
        : (tabLabels.get(agent.tab) ?? (agent.title || agent.program?.name || ""));
    into.set(agent.address, label);
  }
}

// The list's rows, from what the stock rows() worked out: `ordered` (pinned first, then `rest`)
// as { agent, state }, each agent's `helpers` (its sub-agents, depth first), `nested` (the
// addresses a tree shows), `listed` and `all` terminals.
export function rows(
  view,
  t,
  collapsed,
  { all, ordered, pinned, rest, helpers, nested, listed, byPriority, look: state },
) {
  const list = ordered.map((item) => item.agent);
  const shown = focused()?.agent;
  const tabCounts = new Map();
  for (const agent of list) tabCounts.set(agent.tab, (tabCounts.get(agent.tab) ?? 0) + 1);
  const names = new Map();
  labels(view, state, list, tabCounts, all, names);
  const label = (agent) => names.get(agent.address);
  // A row reads "space · detail". An automatic tab number is no detail, unless two rows would
  // otherwise read the same.
  const detail = new Map(list.map((a) => [a.address, /^\d+$/.test(label(a)) ? null : label(a)]));
  const same = new Map();
  const sameKey = (agent) => `${state.spaceName(agent)}\u0000${detail.get(agent.address) ?? ""}`;
  for (const agent of list) same.set(sameKey(agent), (same.get(sameKey(agent)) ?? 0) + 1);
  for (const agent of list)
    if (detail.get(agent.address) == null && same.get(sameKey(agent)) > 1)
      detail.set(agent.address, label(agent));

  const fold = foldButton(view, t);
  const withKids = (agent) => {
    const subs = collapsed ? [] : helpers.get(agent.address);
    const more = detail.get(agent.address);
    const row = agentRow(view, t, agent, subs, { more, collapsed, byPriority, state, label, fold });
    if (view.folded.has(agent.address)) return [row];
    return [
      row,
      ...openSubs(subs, view.folded).map((sub) =>
        subRow(view, t, sub, { shown, fold, listed, state }),
      ),
    ];
  };

  // Groups in list order: spaces (grouped), kinds or priority sections. Agents of a space are
  // next to each other in agents(), so neighbours make a group.
  const groups = pinned.length
    ? [{ id: "pinned", label: "Pinned", members: pinned.map((item) => item.agent) }]
    : [];
  for (const { agent, state: status } of rest) {
    const rank = RANK[status] || RANK.idle;
    const kind = state.kindAt(agent.tab).kind;
    const id = byPriority ? `sec-${rank}` : state.byKind ? `kind-${kind.id}` : `sp-${agent.space}`;
    if (groups.at(-1)?.id === id) groups.at(-1).members.push(agent);
    else if (byPriority)
      groups.push({ id, label: SECTION[rank], status: SECTION_STATUS[rank], members: [agent] });
    else if (state.byKind)
      groups.push({ id, label: kind.label, color: kind.color, members: [agent] });
    else groups.push({ id, label: agent.space_name || "", members: [agent] });
  }
  const header = (group) => groupHeader(view, t, group, { byPriority, byKind: state.byKind });
  forget(view, new Set([...list.map((agent) => agent.address), ...nested]), "ag-");
  const drawn = listRows(view, collapsed, list, groups, withKids, header);
  return list.length || collapsed ? drawn : [emptyNote(t), ...drawn];
}

// 4 px beside the list's own 8: the note lines up with the section's title.
const emptyNote = (t) =>
  div()
    .px(4)
    .flex_none()
    .text_size(12)
    .text_color(t.dim)
    .child(
      "No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not.",
    );

// The Agents header, as the Spaces one: chevron and title fold the list, the sort menu on the right.
// One px less: the block's top border is the rest, so both fold to the same height.
function header(t) {
  const sort = sortOf();
  return sectionHeader(t, { id: "agents", title: "Agents", height: SECTION_HEADER - 1 }).child(
    sectionAction(t, "ag-sort")
      .on_click(() =>
        openOverlay({
          mod: "tasks",
          kind: "popup",
          width: 200,
          height: 172,
          props: { sortMenu: true },
        }),
      )
      .tooltip(`Sort agents: ${sort.label}`)
      .child(svg(`mods/workspace-chrome/${sort.icon}.svg`).size(14)),
  );
}

// The Agents section: its header, the list, and on the rail the button that widens the sidebar.
export function agentList(view, t, collapsed) {
  const list = view.rows(t, collapsed);
  return v_flex()
    .size_full()
    .min_h(0)
    .bg(t.chrome)
    .border_t(1)
    .border_color(t.border)
    .text_size(13)
    .when(!collapsed, (el) => el.child(header(t)))
    .child(
      watchList(
        view,
        v_flex()
          .id("ag-list")
          .flex_1()
          .min_h(0)
          .px(collapsed ? 0 : 8)
          .overflow_y_scrollbar()
          .mode("always")
          .children(list),
      ),
    )
    .when(collapsed, (el) =>
      el.child(
        h_flex()
          .h(32)
          .items_center()
          .justify_center()
          .child(
            div()
              .id("collapse")
              .tooltip("Show the sidebar")
              .text_size(13)
              .text_color(t.dim)
              .hover((s) => s.text_color(t.foreground))
              .on_click(toggleSidebar)
              .child("»"),
          ),
      ),
    )
    .children(tourVeil(t, "agents"));
}
