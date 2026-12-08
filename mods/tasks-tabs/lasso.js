// lasso's additions to the stock `sheet-tabs` mod, called from one-line hooks in main.js.
import { shared, openOverlay } from "herdr";
export { breathing, tintOf, tourVeil } from "./lib/shared.js";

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

// What the Context button takes of the tab row, with its label and as an icon.
export const CONTEXT_WIDTH = { label: 86, icon: 32 };
export const contextButton = (panelButton) =>
  panelButton("context", "Context", "mods/context/context.svg");
