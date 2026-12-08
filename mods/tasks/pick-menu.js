// The popup menus this mod draws instead of a list: a tab's kind, and the Agents list's sort.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, props, closeOverlay, setShared } from "herdr";
import { setKind, kindOf, context } from "./work.js";
import { SORTS, sortOf } from "./order.js";
import { AUTO, kindItems } from "./lib/shared.js";

// The menus take the keyboard like Herdr's own menu: a focus handle and a row.
export function initMenu(view, options, cx) {
  if (!options?.kindMenu && !options?.sortMenu) return false;
  view.at = null;
  view.handle = cx.focus_handle();
  view.handle.focus();
  return true;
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

// The menu the mod was opened as, or null.
export function menuPage(view, t) {
  const options = props();
  if (options?.kindMenu) return kindMenu(view, t);
  return options?.sortMenu ? sortMenu(view, t) : null;
}
