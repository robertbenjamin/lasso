// The tour's part in the agents list (mods/tour), called from a one-line hook in main.js.
import { tourStack } from "./lib/shared.js";

// The stock "Agents" line above the list (main.js `.h(41)`): a collapsed sidebar draws no title.
const TITLE_HEIGHT = 41;

// The list's rows, as main.js builds them, each measured for the tour's sparkle (tour.anchors
// "agents": a group header by its id, an agent's row by its address, its sub-rows after it).
export function listRows(view, collapsed, list, groups, withKids, header) {
  const agent = (a, i) =>
    withKids(a, i).map((el, j) => ({ key: j ? `${a.address}/${j}` : a.address, el }));
  const parts = collapsed
    ? list.flatMap(agent)
    : groups.flatMap((g) => [
        { key: `group:${g.id}`, el: header(g) },
        ...(view.folded.has(g.id) ? [] : g.members.flatMap(agent)),
      ]);
  return tourStack("agents", parts, {
    top: collapsed ? -TITLE_HEIGHT : 0,
    scroll: view.listScroll,
  });
}
