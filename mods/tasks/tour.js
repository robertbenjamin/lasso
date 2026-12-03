// The list's rows as main.js builds them (a one-line hook), with the New work still starting on
// top. Each is measured for the tour's sparkle, and slides when its place changes (motion.js).
import { theme } from "herdr";
import { tourStack } from "./lib/shared.js";
import { slide } from "./motion.js";
import { startingRows, handoffs } from "./starting.js";

// The stock "Agents" line above the list (main.js `.h(41)`): a collapsed sidebar draws no title.
const TITLE_HEIGHT = 41;

// tour.anchors "agents": a group header by its id, an agent's row by its address, its sub-rows
// after it, a Starting row as `job:<id>`.
export function listRows(view, collapsed, list, groups, withKids, header) {
  const agent = (a, i) =>
    withKids(a, i).map((el, j) => ({ key: j ? `${a.address}/${j}` : a.address, el }));
  const starting = startingRows(view, theme(), list, collapsed);
  const parts = [
    ...starting,
    ...(collapsed
      ? list.flatMap(agent)
      : groups.flatMap((g) => [
          { key: `group:${g.id}`, el: header(g) },
          ...(view.folded.has(g.id) ? [] : g.members.flatMap(agent)),
        ])),
  ];
  const measured = tourStack("agents", parts, {
    top: collapsed ? -TITLE_HEIGHT : 0,
    scroll: view.listScroll,
  });
  const from = handoffs(view, list, new Set(starting.map((part) => part.key)));
  // An agent's row or sub-row that went (its group folded), drawn again to fade out.
  const rebuild = (key) => {
    const [, address, j = 0] = /^(.*?)(?:\/(\d+))?$/.exec(key);
    const i = list.findIndex((a) => a.address === address);
    return i < 0 ? null : (withKids(list[i], i)[j] ?? null);
  };
  return slide(
    view,
    collapsed,
    parts.map((part, i) => ({ key: part.key, el: measured[i] })),
    from,
    rebuild,
  );
}
