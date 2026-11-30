// The Work inbox: the sidebar's Work row (props nav, nav.js), and the page behind it in the
// layout's "board-page": its bar (props boardBar) and the threads that need you (props board,
// page.js). mods/lasso-data writes the task.* state it reads.

import { View } from "gpui-kit";
import { props, theme, layout, nextCommand } from "herdr";
import { keepConfFresh, toggleBoard, find } from "./lib/shared.js";
import { inbox, bar } from "./page.js";
import { nav } from "./nav.js";

// Below this width the sidebar shows only icons, and the Work row only its tile.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

export default class Inbox extends View {
  init(_props, cx) {
    keepConfFresh(cx);
    const { board, nav } = props() ?? {};
    // The page takes the keyboard while it shows (page.js).
    if (board) this.keys = cx.focus_handle();
    // ⌘K. Only the Work row's copy listens, so a shown page doesn't toggle it twice.
    if (nav)
      cx.spawn(async () => {
        for (;;) if ((await nextCommand()) === "board") toggleBoard();
      });
    else cx.timer.every(30000, (cx) => cx.notify()); // the page's "5m ago" texts
  }

  render(cx) {
    const t = theme();
    // Focus cannot move while a view draws: the page takes the keyboard right after.
    this.afterDraw = (run) => cx.timer.after(1, run);
    const { board, boardBar } = props() ?? {};
    if (board) return inbox(this, t);
    if (boardBar) return bar(t);
    return nav(t, narrow());
  }
}
