// Rows that change place in the list slide there, as the Context panel's timeline does: each is
// drawn where it belongs, shifted back to where it was, and eases to its place.
import { div } from "gpui-kit";
import { AGENT_ROW, stackHeight } from "./lib/shared.js";

const MOVE = { duration: 300, easing: "ease-in-out" };
// Less is a row measured for the first time (a guessed height corrected), not a move.
const SMALLEST = 8;

// `was`: each key's y last time. `from`: a new key → the old key whose place it takes. Returns
// each key's y now, how far each one that moved is drawn from its place, and the new ones. A
// new row (a group opened) comes out from under the row above it, as the rows below make room.
export function listMotion(was, keys, heightOf, from = new Map()) {
  const at = new Map(),
    moves = new Map(),
    enters = new Set();
  let y = 0,
    under = 0; // the old bottom of the last row that was there before
  for (const key of keys) {
    at.set(key, y);
    let before = was.get(key) ?? was.get(from.get(key));
    if (before !== undefined) under = before + heightOf(key);
    else if (was.size) {
      before = under;
      enters.add(key);
    }
    if (before !== undefined && Math.abs(before - y) >= SMALLEST) moves.set(key, before - y);
    y += heightOf(key);
  }
  return { at, moves, enters };
}

// `parts`: [{ key, el }] top to bottom. A move draws its row under a new id at its old place,
// then 30 ms later eases it home: the start pose, then the end pose.
export function slide(view, collapsed, parts, from) {
  const motion = (view.motion ??= { was: new Map(), n: new Map() });
  // The icon rail and the full list place rows differently: no slide between them.
  if (motion.collapsed !== collapsed) motion.was = new Map();
  motion.collapsed = collapsed;
  const { at, moves, enters } = listMotion(
    motion.was,
    parts.map((part) => part.key),
    (key) => stackHeight("agents", key) ?? AGENT_ROW,
    from,
  );
  motion.was = at;
  for (const key of motion.n.keys()) if (!at.has(key)) motion.n.delete(key);
  for (const key of new Set([...moves.keys(), ...enters]))
    motion.n.set(key, (motion.n.get(key) ?? 0) + 1);
  if (moves.size || enters.size) view.redrawIn?.(30);
  return parts.map(({ key, el }) =>
    div()
      .id(`mv-${key}-${motion.n.get(key) ?? 0}`)
      .flex_none()
      .relative()
      .top(moves.get(key) ?? 0)
      .opacity(enters.has(key) ? 0 : 1)
      .transition("top", MOVE)
      .transition("opacity", MOVE)
      .child(el),
  );
}
