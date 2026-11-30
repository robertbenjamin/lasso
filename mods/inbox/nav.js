// The sidebar's Work row: it opens the Inbox, and its tile and count say how work is going.

import { div, svg, PathBuilder, Background } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { boardShown, toggleBoard, tourVeil } from "./lib/shared.js";
import { summary } from "./rows.js";

// Its motion says how work is going. Painted paths ignore a parent's opacity, so the moving
// layers are plain fills.
const ROUNDED18 = () =>
  PathBuilder.fill()
    .move_to(5, 0)
    .line_to(13, 0)
    .arc_to(5, 5, 0, false, true, 18, 5)
    .line_to(18, 13)
    .arc_to(5, 5, 0, false, true, 13, 18)
    .line_to(5, 18)
    .arc_to(5, 5, 0, false, true, 0, 13)
    .line_to(0, 5)
    .arc_to(5, 5, 0, false, true, 5, 0)
    .close()
    .build();
const paint = (angle, from, to) =>
  globalThis.window
    .paint_path(ROUNDED18(), Background.linear_gradient(angle, from, to))
    .absolute()
    .top(0)
    .left(0)
    .size_full();
const wash = (id, color, to, period) =>
  div()
    .id(`wash-${id}`)
    .absolute()
    .top(0)
    .left(0)
    .size_full()
    .rounded(5)
    .bg(color)
    .loop("opacity", { from: 0, to, period });
const workTile = (mood) =>
  h_flex()
    .relative()
    .size(18)
    .flex_none()
    .items_center()
    .justify_center()
    .child(mood === "needs" ? paint(135, "#a855f7", "#f43f5e") : paint(135, "#8b5cf6", "#ec4899"))
    .when(mood === "busy", (el) =>
      el
        .child(wash("busy-pink", "#f472b6", 0.45, 4600))
        .child(wash("busy-indigo", "#818cf8", 0.3, 3100)),
    )
    .when(mood === "needs", (el) =>
      el
        .child(wash("needs-rose", "#fb7185", 0.5, 2400))
        .child(wash("needs-fuchsia", "#e879f9", 0.3, 1700)),
    )
    .child(paint(180, "#ffffff38", "#ffffff00"))
    .child(svg("mods/workspace-chrome/check.svg").size(11).text_color("#ffffff"));

export function nav(t, narrow) {
  const shown = boardShown();
  const { total, needs, working } = summary();
  const tile = workTile(needs ? "needs" : working ? "busy" : "calm");
  const button = (el) =>
    el
      .id("work-nav")
      .h(32)
      .items_center()
      .rounded(8)
      .when(shown, (el) => el.bg(t.selected))
      .when(!shown, (el) => el.hover((s) => s.bg(t.hover)))
      .tooltip("Work inbox (⌘K)")
      .on_click(() => toggleBoard());
  const frame = v_flex().size_full().bg(t.chrome).text_size(13).justify_center();
  // Last, so it lies over the button.
  const veil = tourVeil(t, "nav");
  if (narrow) {
    return frame
      .child(
        button(h_flex().mx(8).justify_center().gap(4))
          .child(tile)
          .when(needs > 0, (el) => el.child(div().text_color(t.blocked).child("●"))),
      )
      .children(veil);
  }
  return frame
    .px(8)
    .child(
      button(h_flex().px(8).flex_none().gap(9))
        .child(tile)
        .child(div().flex_shrink(0).text_color(t.foreground).child("Work"))
        .child(
          h_flex()
            .flex_1()
            .min_w(0)
            .gap(5)
            .justify_end()
            .items_center()
            .text_size(11.5)
            .text_color(t.dim)
            .when(needs > 0, (el) =>
              el.child(
                div()
                  .flex_none()
                  .text_color(t.blocked)
                  .child(`● ${needs} need${needs === 1 ? "s" : ""} you`),
              ),
            )
            .when(needs === 0 && total > 0, (el) =>
              el.child(div().flex_none().child(String(total))),
            ),
        ),
    )
    .children(veil);
}
