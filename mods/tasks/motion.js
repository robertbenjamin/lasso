// Rows that change place in the list slide there, as the Context panel's timeline does: each is
// drawn where it belongs, shifted back to where it was, and eases to its place.
import { div } from "gpui-kit";
import { AGENT_ROW, stackHeight } from "./lib/shared.js";

const MOVE = { duration: 300, easing: "ease-in-out" },
  FADE = { duration: 200, easing: "ease-out" };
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

// The rows that went, each to fade out where it was: drawn under the nearest row that stays
// (above it, else below), `by` px from that row's old place. A row taken over (`from`) goes at once.
export function leavers(was, at, from = new Map()) {
  const old = [...was.keys()],
    taken = new Set(from.values()),
    out = [];
  old.forEach((key, i) => {
    if (at.has(key) || taken.has(key)) return;
    const anchor =
      old.slice(0, i).findLast((k) => at.has(k)) ?? old.slice(i + 1).find((k) => at.has(k));
    if (anchor) out.push({ key, anchor, by: was.get(key) - was.get(anchor) });
  });
  return out;
}

// `parts`: [{ key, el }] top to bottom. `rebuild(key)`: a row that went, drawn again for its
// fade, or null. A change draws its row under a new id in its start pose (where it was, or
// faded), then 30 ms later eases it to its end pose.
export function slide(view, collapsed, parts, from, rebuild) {
  const motion = (view.motion ??= { was: new Map(), n: new Map(), seq: 0, ghosts: new Map() });
  // The icon rail and the full list place rows differently: no slide between them.
  if (motion.collapsed !== collapsed) {
    motion.was = new Map();
    motion.ghosts.clear();
  }
  motion.collapsed = collapsed;
  const { at, moves, enters } = listMotion(
    motion.was,
    parts.map((part) => part.key),
    (key) => stackHeight("agents", key) ?? AGENT_ROW,
    from,
  );
  const now = Date.now();
  for (const gone of leavers(motion.was, at, from))
    motion.ghosts.set(gone.key, { ...gone, n: ++motion.seq, since: now });
  motion.was = at;
  for (const key of motion.n.keys()) if (!at.has(key)) motion.n.delete(key);
  for (const key of new Set([...moves.keys(), ...enters])) motion.n.set(key, ++motion.seq);

  // Each anchor's fading rows, drawn again while they fade.
  const ghosts = new Map();
  for (const [key, ghost] of motion.ghosts) {
    const el =
      now - ghost.since < FADE.duration + 60 &&
      !at.has(key) &&
      at.has(ghost.anchor) &&
      rebuild(key);
    if (!el) {
      motion.ghosts.delete(key);
      continue;
    }
    const fresh = ghost.since === now;
    if (!ghosts.has(ghost.anchor)) ghosts.set(ghost.anchor, []);
    ghosts.get(ghost.anchor).push(
      div()
        .id(`gh-${key}-${ghost.n}`)
        .absolute()
        .left(0)
        .w_full()
        .top(ghost.by)
        .opacity(fresh ? 1 : 0)
        .transition("opacity", FADE)
        .child(el),
    );
  }
  const started = [...motion.ghosts.values()].some((ghost) => ghost.since === now);
  if (moves.size || enters.size || started) view.redrawIn?.(30);
  if (started) view.redrawIn?.(FADE.duration + 90); // then the faded rows go

  return parts.map(({ key, el }) =>
    div()
      .id(`mv-${key}-${motion.n.get(key) ?? 0}`)
      .flex_none()
      .relative()
      .top(moves.get(key) ?? 0)
      .opacity(enters.has(key) ? 0 : 1)
      .transition("top", MOVE)
      .transition("opacity", FADE)
      .child(el)
      .children(ghosts.get(key) ?? []),
  );
}
