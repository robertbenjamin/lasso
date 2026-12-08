// lasso's additions to the stock `sheet-tabs` mod, called from one-line hooks in main.js.
import { div, svg, image } from "gpui-kit";
import { shared, openOverlay } from "herdr";
import { breathing, tintOf } from "./lib/shared.js";
export { tourVeil } from "./lib/shared.js";

export const tabName = (tab, name) => (shared("sidebar.short") ?? {})[tab.id] ?? name;

// A popup needs its height up front: 236 is menuHeight() in lib/kinds.js for these 7
// entries.
export const tabMenu = (tab, space) =>
  openOverlay({
    mod: "tasks",
    kind: "popup",
    width: 200,
    height: 236,
    at: "pointer",
    props: { kindMenu: tab.id, tabSpace: space.id },
  });

// The tab's program icon, as the stock tab draws it, with lasso's working arc on it. `ink` is
// the stock text color; on a tab that took its program's color (`onProgram`) the arc takes it too.
export function tabIcon(tab, lead, t, ink, onProgram) {
  const program = lead?.program;
  const pic = program?.icon
    ? div()
        .flex_none()
        .opacity(tab.active ? 1 : 0.6)
        .child(
          program.tint ? svg(program.icon).size(14).text_color(ink) : image(program.icon).size(14),
        )
    : null;
  const tint = onProgram ? ink : tintOf(t, lead?.cwd);
  return [breathing(`tab-pic-${tab.id}`, tab.status === "working", pic, t, tint)].filter(Boolean);
}

// What the Context button takes of the tab row, with its label and as an icon: as much as the
// stock Changes button, whose label is as long.
export const CONTEXT_WIDTH = { label: 86, icon: 32 };
export const contextButton = (panelButton) =>
  panelButton("context", "Context", "mods/context/context.svg");
