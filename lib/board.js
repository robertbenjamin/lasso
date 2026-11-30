// The layout's "work-stack" shows either "work" (tab bar and terminals) or "board-page" (the
// Work inbox, mods/inbox). Any navigation hides the page. The Inbox and the sidebar both show
// and hide it.
import { run, shared, setShared, focused, layout } from "herdr";
import { find } from "./config.js";

// The thread the Inbox's card shows (mods/inbox writes it), so the sidebar selects its row.
export const SHOWN = "inbox.shown";

export const boardShown = () => find(layout(), "work-stack")?.active === "board-page";

// `back`: closing gives the keyboard back to the pane the page was opened from. Only for a
// plain close (Esc, Close, the toggle): any other close already focused where you went.
export const showBoard = (on, { back = false } = {}) => {
  if (on === boardShown()) return;
  if (on) {
    // Saved now, because a hidden board doesn't see tab changes. `opened` tells the page to
    // take the keyboard and which agent you came from (mods/inbox/page.js).
    const from = focused();
    setShared("inbox.from", from?.tab ?? null);
    setShared("inbox.opened", {
      at: Date.now(),
      pane: from?.pane ?? null,
      terminal: from?.terminal ?? null,
    });
  }
  run("layout.select", { stack: "work-stack", child: on ? "board-page" : "work" });
  const pane = shared("inbox.opened")?.pane;
  if (!on && back && pane) run("pane.focus", { pane });
};
export const toggleBoard = () => showBoard(!boardShown(), { back: true });
