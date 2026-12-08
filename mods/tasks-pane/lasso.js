// lasso's additions to the stock `sheet-pane` mod, called from one-line hooks in main.js.
import { div } from "gpui-kit";
import { shared } from "herdr";
export { tourVeil } from "./lib/shared.js";

// A child agent shows its own label, never its parent tab's title.
export function taskLabel(pane) {
  if (!pane.program?.agent) return null;
  const kids = shared("sidebar.child") ?? {};
  return pane.terminal in kids
    ? kids[pane.terminal] || null
    : (shared("sidebar.short") ?? {})[pane.tab];
}

export const taskChip = (task, t) =>
  div().flex_none().truncate().max_w(260).text_color(t.muted).child(`· ${task}`);
