// The Agents list's order: the three sorts, and holding the order still under the pointer.
import { shared } from "herdr";
import { RANK } from "./work.js";

// "agents.sort" is Herdr's own key: its "grouped" is read by the stock code too.
const KIND_SORT = { id: "kind", label: "By kind", icon: "archive" };
export const SORTS = [
  { id: "priority", label: "Priority", icon: "clock" },
  { id: "grouped", label: "Grouped by space", icon: "layers" },
  KIND_SORT,
];
export const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
export const byKind = () => sortOf().id === KIND_SORT.id;

// "By kind" groups by kind. While the pointer is over the list, the order holds still, so
// nothing moves under the cursor. The window is asked for the pointer, since a popup can end a
// hover while the pointer stays. `items` are the stock { agent, state }, sorted in place; the
// stock code puts the pinned ones first after this.
export function holdStill(view, items, state, byPriority) {
  const needsYou = (item) => (item.state === "blocked" ? 1 : 0);
  if (state.byKind)
    items.sort(
      (x, y) =>
        state.order(x.agent, y.agent) || needsYou(y) - needsYou(x) || y.agent.seq - x.agent.seq,
    );

  const bounds = view.listBounds,
    pointer = bounds && globalThis.window.mouse_position();
  const holding = Boolean(
    pointer &&
    pointer.x >= bounds.x &&
    pointer.x <= bounds.x + bounds.width &&
    pointer.y >= bounds.y &&
    pointer.y <= bounds.y + bounds.height,
  );
  if (!holding || !view.frozen) {
    view.frozen = {
      order: items.map((item) => item.agent.address),
      state: new Map(items.map((item) => [item.agent.address, item.state])),
    };
    return;
  }

  const LAST = 1e9;
  const place = new Map(view.frozen.order.map((address, i) => [address, i]));
  const spacePlace = new Map();
  for (const address of view.frozen.order) {
    const space = items.find((item) => item.agent.address === address)?.agent.space;
    if (space && !spacePlace.has(space)) spacePlace.set(space, spacePlace.size);
  }
  for (const item of items) item.state = view.frozen.state.get(item.agent.address) ?? item.state;
  const rank = (item) => RANK[item.state] ?? 0;
  const byGroup = (x, y) =>
    byPriority
      ? rank(y) - rank(x)
      : state.byKind
        ? state.order(x.agent, y.agent)
        : (spacePlace.get(x.agent.space) ?? LAST) - (spacePlace.get(y.agent.space) ?? LAST);
  const byPlace = (x, y) =>
    (place.get(x.agent.address) ?? LAST) - (place.get(y.agent.address) ?? LAST);
  items.sort(
    (x, y) =>
      Number(y.agent.pinned) - Number(x.agent.pinned) ||
      (x.agent.pinned ? 0 : byGroup(x, y)) ||
      byPlace(x, y),
  );
}
