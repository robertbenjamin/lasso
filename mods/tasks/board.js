// The layout's "work-stack" shows either "work" (tab bar and terminals) or "board-page"
// (the Inbox and its bar, inbox.js). Any navigation hides the page. This file: showing the
// page, and the pieces its rows share with the sidebar.

import { h_flex } from "gpui-base";
import { run, shared, setShared, focused } from "herdr";
import { prLook, boardShown, openUrl } from "./lib/shared.js";

// `back`: closing gives the keyboard back to the pane the page was opened from. Only for a
// plain close (Esc, Close, the toggle): any other close already focused where you went.
export const showBoard = (on, { back = false } = {}) => {
  if (on === boardShown()) return;
  if (on) {
    // Saved now, because a hidden board doesn't see tab changes. `opened` tells the page to
    // take the keyboard and which agent you came from (inbox.js).
    const from = focused();
    setShared("task.boardFrom", from?.tab ?? null);
    setShared("task.boardOpened", {
      at: Date.now(),
      pane: from?.pane ?? null,
      terminal: from?.terminal ?? null,
    });
  }
  run("layout.select", { stack: "work-stack", child: on ? "board-page" : "work" });
  const pane = shared("task.boardOpened")?.pane;
  if (!on && back && pane) run("pane.focus", { pane });
};
export const toggleBoard = () => showBoard(!boardShown(), { back: true });

export function prChip(t, pr) {
  const { label, fill } = prLook(t, pr);
  return h_flex()
    .id(`pr-${pr.url}`)
    .flex_none()
    .h(20)
    .px(7)
    .rounded(5)
    .items_center()
    .bg(fill ? fill.bg + (pr.merged ? "e6" : "33") : t.raised)
    .text_size(11)
    .text_color(fill?.fg ?? t.muted)
    .cursor_pointer()
    .hover((s) => s.bg(fill ? fill.bg + (pr.merged ? "ff" : "66") : t.hover))
    .tooltip(`${pr.title} (${label})`)
    .on_click((_e, cx) => {
      cx.stop_propagation();
      openUrl(cx, pr.url);
    })
    .child(`#${pr.number}`);
}
