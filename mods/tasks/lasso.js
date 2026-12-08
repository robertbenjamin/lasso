// lasso's additions to the Agents list of the stock `sheet-side` mod, called from one-line hooks
// in agents.js and main.js (L.*). `view` is the stock AgentList: lasso keeps its own state on it.
// With props, this mod draws the kind or the sort menu instead of a list (see page()). The Work
// row and the Work inbox are mods/inbox.

import { div, svg } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import {
  run,
  focused,
  props,
  closeOverlay,
  openOverlay,
  nextCommand,
  panes,
  spaces,
  terminals,
  knownAgents,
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
import { spaceCard, statusIcon, icon, forget } from "./look.js";
import {
  solid,
  fadeText,
  tintOf,
  workingTitle,
  keepConfFresh,
  repoAlias,
  boardShown,
  leadPanes,
  tourVeil,
  AGENT_ROW,
  toggleSection,
  sectionHeader,
  sectionAction,
  SECTION_HEADER,
  repoOf,
  repoSpace,
  KINDS,
  AUTO,
  kindItems,
  openKindMenu,
  statusMark,
  showBoard,
  prChip,
  SHOWN,
} from "./lib/shared.js";
export { heldStatus } from "./work.js";

// "agents.sort" is Herdr's own key: its "grouped" is read by the stock code too.
const KIND_SORT = { id: "kind", label: "By kind", icon: "archive" };
const SORTS = [
  { id: "priority", label: "Priority", icon: "clock" },
  { id: "grouped", label: "Grouped by space", icon: "layers" },
  KIND_SORT,
];
const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
export const byKind = () => sortOf().id === KIND_SORT.id;
const SECTION = { 4: "Needs you", 3: "Done", 2: "Working", 1: "Idle" };
const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };

// A pin keeps an agent at the top of the list, whatever its kind.
const PIN_SVG = "mods/workspace-chrome/pin.svg";

function togglePin(address) {
  const agent = address && terminals().find((x) => x.address === address);
  if (agent) run("terminal.pin", { terminal: address, pinned: !agent.labels?.["herdr.pinned"] });
}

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

function cycleKind(tab) {
  const { kind, manual } = kindOf(tab, context().info);
  setKind(tab, manual ? (KINDS[KINDS.indexOf(kind) + 1]?.id ?? AUTO.id) : KINDS[0].id);
}

// The menus take the keyboard like Herdr's own menu: a focus handle and a row.
export function initMenu(view, options, cx) {
  if (!options?.kindMenu && !options?.sortMenu) return false;
  view.at = null;
  view.handle = cx.focus_handle();
  view.handle.focus();
  return true;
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
  cx.spawn(async () => {
    try {
      for (const agent of await knownAgents())
        if (agent.run?.[0]) agentCommands.add(agent.run[0].split("/").pop());
    } catch {}
  });
  cx.timer.every(2000, (cx) => {
    if (silentPanes().length) cx.notify();
  });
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

// An agent reports a status only once it has started. Before that it may sit on a screen that
// needs you (trust this folder, login, MCP approval), so a silent agent pane gets a row.
const SETUP_MS = 5000;
const firstSeen = new Map();
// Herdr opens an agent inside the login shell, so the pane's program is the shell at first.
const agentCommands = new Set(["claude"]);
const runsAgent = (argv) =>
  (argv ?? []).some((arg) => agentCommands.has(String(arg).split("/").pop()));
function silentPanes() {
  const silent = panes().filter((p) => p.terminal && !p.status);
  if (!silent.length) return silent;
  const argvOf = new Map(terminals().map((t) => [t.address, t.argv]));
  return silent.filter((p) => p.program?.agent || runsAgent(argvOf.get(p.terminal)));
}

function withSetup(list) {
  const now = Date.now();
  const silent = silentPanes();
  for (const terminal of firstSeen.keys())
    if (!silent.some((p) => p.terminal === terminal)) firstSeen.delete(terminal);
  const rows = [];
  for (const pane of silent) {
    if (!firstSeen.has(pane.terminal)) firstSeen.set(pane.terminal, now);
    if (
      now - firstSeen.get(pane.terminal) < SETUP_MS ||
      list.some((a) => a.address === pane.terminal)
    )
      continue;
    const space = spaces().find((s) => s.tabs.some((tab) => tab.id === pane.tab));
    const tabIndex = space?.tabs.findIndex((tab) => tab.id === pane.tab) ?? -1;
    rows.push({
      address: pane.terminal,
      pane: pane.pane,
      space: space?.id ?? "",
      space_name: space?.name ?? "",
      tab: pane.tab,
      tab_index: tabIndex,
      tab_name: space?.tabs[tabIndex]?.name ?? "",
      status: "blocked",
      app: null,
      program: pane.program?.agent ? pane.program : { ...pane.program, name: "Agent" },
      title: pane.title,
      seq: 0,
      pinned: false,
      focused: pane.focused,
      setup: true,
    });
  }
  return rows.length ? [...list, ...rows] : list;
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
  const options = props();
  if (options?.kindMenu) return kindMenu(view, t);
  return options?.sortMenu ? sortMenu(view, t) : null;
}

// Built like Herdr's own menu (mods/menu). An entry with `cmd` runs that command instead of
// being picked. `view.at` is the keyboard row.
function pickMenu(view, t, entries, current, pick, title) {
  if (view.at == null)
    view.at = Math.max(
      0,
      entries.findIndex((entry) => entry.id === current),
    );
  const close = () => closeOverlay(props().overlay);
  const choose = (entry) => {
    close();
    if (entry.cmd) run(entry.cmd, entry.args);
    else pick(entry);
  };
  const row = (entry, i) =>
    h_flex()
      .id(`pick-${entry.id}`)
      .h(31)
      .px(8)
      .gap(9)
      .items_center()
      .rounded(7)
      .text_color(t.foreground)
      .when(i === view.at, (el) => el.bg(t.selected))
      .hover((el) => el.bg(t.hover))
      .on_click(() => choose(entry))
      .child(
        entry.icon
          ? svg(`mods/workspace-chrome/${entry.icon}.svg`).size(14).flex_none().text_color(t.muted)
          : div()
              .size(8)
              .mx(3)
              .flex_none()
              .rounded(4)
              .bg(t[entry.dot] ?? t.dim),
      )
      .child(div().flex_1().child(entry.label))
      .when(entry.id === current, (el) =>
        el.child(
          svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground),
        ),
      );
  const separator = () => div().mx(7).my(4).h(1).bg(t.border);
  return v_flex()
    .id("pick-menu")
    .track_focus(view.handle)
    .w_full()
    .min_h(0)
    .p(5)
    .bg(t.popover)
    .text_size(12.8)
    .on_key_down((e, cx) => {
      if (e.key === "down") view.at = (view.at + 1) % entries.length;
      else if (e.key === "up") view.at = (view.at + entries.length - 1) % entries.length;
      else if (e.key === "enter") return choose(entries[view.at]);
      else if (e.key === "escape") return close();
      else return;
      cx.notify();
    })
    .when(Boolean(title), (el) =>
      el.child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).child(title)),
    )
    .children(
      entries.flatMap((entry, i) => (entry.sep ? [separator(), row(entry, i)] : [row(entry, i)])),
    );
}

const sortMenu = (view, t) =>
  pickMenu(
    view,
    t,
    SORTS,
    sortOf().id,
    (picked) => setShared("agents.sort", picked.id),
    "Sort agents",
  );

function kindMenu(view, t) {
  const { kindMenu: tab, tabSpace, pin } = props();
  const now = kindOf(tab, context().info);
  return pickMenu(
    view,
    t,
    kindItems(tab, tabSpace, pin, now),
    now.manual ? now.kind.id : AUTO.id,
    (picked) => setKind(tab, picked.id),
  );
}

function focusPane(pane) {
  run("pane.focus", { pane });
  showBoard(false);
}

// Read once per render: each host read copies a whole list.
export function renderState(view) {
  const paneList = panes();
  const { info, prs } = context(paneList);
  view.prs = prs;
  view.paneOf = new Map(paneList.filter((p) => p.terminal).map((p) => [p.terminal, p]));
  const cwdOf = (agent) => view.paneOf.get(agent.address)?.cwd;
  const kindAt = (tab) => kindOf(tab, info);
  const allSpaces = spaces();
  const hoverSpace = shared("space.hover") ?? null;
  return {
    info,
    paneList,
    allSpaces,
    kindAt,
    onBoard: boardShown(),
    inboxShown: shared(SHOWN) ?? null,
    hoverSpace,
    hovered: hoverSpace ? allSpaces.find((s) => s.id === hoverSpace) : null,
    byKind: byKind(),
    order: (x, y) => KINDS.indexOf(kindAt(x.tab).kind) - KINDS.indexOf(kindAt(y.tab).kind),
    repoName: (agent) => repoOf(agent.space_name, cwdOf(agent)),
    spaceName: (agent) => spaceLabel(agent.space_name, cwdOf(agent)),
  };
}

// "By kind" groups by kind. While the pointer is over the list, the order holds still, so
// nothing moves under the cursor. The window is asked for the pointer, since a popup can end a
// hover while the pointer stays. `items` are the stock { agent, state }, sorted in place; the
// stock code puts the pinned ones first after this.
export function holdStill(view, items, state, byPriority) {
  const needsYou = (item) => (item.state === "blocked" ? 1 : 0);
  if (state.byKind)
    items.sort(
      (x, y) =>
        state.order(x.agent, y.agent) || needsYou(y) - needsYou(x) || y.agent.seq - x.agent.seq,
    );

  const bounds = view.listBounds,
    pointer = bounds && globalThis.window.mouse_position();
  const holding = Boolean(
    pointer &&
    pointer.x >= bounds.x &&
    pointer.x <= bounds.x + bounds.width &&
    pointer.y >= bounds.y &&
    pointer.y <= bounds.y + bounds.height,
  );
  if (!holding || !view.frozen) {
    view.frozen = {
      order: items.map((item) => item.agent.address),
      state: new Map(items.map((item) => [item.agent.address, item.state])),
    };
    return;
  }

  const LAST = 1e9;
  const place = new Map(view.frozen.order.map((address, i) => [address, i]));
  const spacePlace = new Map();
  for (const address of view.frozen.order) {
    const space = items.find((item) => item.agent.address === address)?.agent.space;
    if (space && !spacePlace.has(space)) spacePlace.set(space, spacePlace.size);
  }
  for (const item of items) item.state = view.frozen.state.get(item.agent.address) ?? item.state;
  const rank = (item) => RANK[item.state] ?? 0;
  const byGroup = (x, y) =>
    byPriority
      ? rank(y) - rank(x)
      : state.byKind
        ? state.order(x.agent, y.agent)
        : (spacePlace.get(x.agent.space) ?? LAST) - (spacePlace.get(y.agent.space) ?? LAST);
  const byPlace = (x, y) =>
    (place.get(x.agent.address) ?? LAST) - (place.get(y.agent.address) ?? LAST);
  items.sort(
    (x, y) =>
      Number(y.agent.pinned) - Number(x.agent.pinned) ||
      (x.agent.pinned ? 0 : byGroup(x, y)) ||
      byPlace(x, y),
  );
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
  // The Work page names a thread as its row here does. A tab number says nothing: it keeps its own.
  publish(
    "sidebar.labels",
    Object.fromEntries([...into].filter(([, label]) => label && !/^\d+$/.test(label))),
  );
}

// On the Work page the row of the thread its card shows is the selected one, not the agent
// you came from.
const isSelected = (agent, state) =>
  state.onBoard ? agent.address === state.inboxShown : agent.focused;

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
    .on_click(() => focusPane(agent.pane))
    .child(statusIcon(t, agent.address, agent.status, agent.focused, pic, tint, view.redrawIn));
}

function agentRow(view, t, agent, subs, { more, collapsed, byPriority, state, label, fold }) {
  // An agent on another machine (`vps/t7`) says which.
  const machine = agent.address.includes("/") ? agent.address.split("/")[0] : null;
  const pic = icon(agent.program, t.foreground);
  const tint = tintOf(t, view.paneOf.get(agent.address)?.cwd, agent.space);
  const spaceName = state.spaceName(agent) || label(agent);
  if (collapsed) return railRow(view, agent, t, pic, spaceName, isSelected(agent, state), tint);
  const selected = isSelected(agent, state);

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

  const pr = state.kindAt(agent.tab).pr;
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
      cx.notify();
    })
    .on_click(() => focusPane(agent.pane))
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
    .when(Boolean(pr), (el) => el.child(prChip(t, pr)))
    .when(Boolean(agent.pinned), (el) => el.child(unpinButton(t, agent)));
}

// `sub` is the stock { terminal, status, lines: tree lines }, plus `kids`: its own sub-agents.
// `listed`: the agents with a pane (address → status). The others can only be peeked at.
function subRow(view, t, sub, shown, fold, listed) {
  const kid = sub.terminal;
  const pane = view.paneOf?.get(kid.address);
  const status = sub.status ?? "idle";
  const selected = kid.address === shown && !boardShown();
  const own = childLabel(kid, pane, view.prs ?? []);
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
    .when(Boolean(own.pr), (el) => el.child(div().mx(6).child(prChip(t, own.pr))));
}

// The fold chevron of a row with sub-agents; folded, the count too, colored by the most urgent one.
const foldButton = (view, t) => (agent, subs) => {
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
function groupHeader(view, t, group, { byPriority, byKind }) {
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
  view.count = list.length;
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
      ...openSubs(subs, view.folded).map((sub) => subRow(view, t, sub, shown, fold, listed)),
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
  return listRows(view, collapsed, list, groups, withKids, header);
}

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
export function agentList(view, t, collapsed, toggleSidebar) {
  const list = view.rows(t, collapsed);
  return v_flex()
    .size_full()
    .min_h(0)
    .bg(t.chrome)
    .border_t(1)
    .border_color(t.border)
    .text_size(13)
    .when(!collapsed, (el) => el.child(header(t)))
    .when(view.count === 0 && !collapsed, (el) =>
      el.child(
        div()
          .px(12)
          .text_size(12)
          .text_color(t.dim)
          .child(
            "No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not.",
          ),
      ),
    )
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
