// Rows in the list move as the Context panel's timeline does:
// - a row that changes place slides there: drawn where it belongs, shifted back to where it
//   was, then eased home;
// - a new row unfolds where it belongs (its height grows from 0) as it fades in, and a row that
//   goes folds away the same way, so the rows around it are pushed, never crossed.
import { div } from "gpui-kit";
import { AGENT_ROW, stackHeight } from "./lib/shared.js";

const MOVE = { duration: 240, easing: "ease-in-out" }, // a row unfolding or folding away
  FADE = { duration: 160, easing: "ease-out" },
  // A row changing place: a touch quicker, and it settles with a barely-there overshoot.
  SWAP = { response: 243, damping: 0.76 };
// Less is a row measured for the first time (a guessed height corrected), not a move.
const SMALLEST = 8;

// `was`: each key's y last time, top to bottom. `keys`: the rows now. `from`: a new key → the
// old key whose place it takes. `kept(key)`: a row that went can still be drawn, to fold away.
// Returns `at` (each key's y once settled), `moves` (key → px it starts from its place), `enters`
// (the rows that unfold) and `leaves` ([{ key, after }]: the rows that fold away, each under the
// row `after`, null on top).
export function listMotion(was, keys, heightOf, { from = new Map(), kept = () => false } = {}) {
  const old = [...was.keys()],
    here = new Set(keys),
    taken = new Set(from.values()),
    leaves = [];
  old.forEach((key, i) => {
    if (here.has(key) || taken.has(key) || !kept(key)) return;
    leaves.push({ key, after: old.slice(0, i).findLast((k) => here.has(k)) ?? null });
  });
  // At the start the new rows have no height yet, and the rows that go still have theirs.
  const at = new Map(),
    moves = new Map(),
    enters = new Set();
  let y = 0,
    settled = 0;
  const folding = (after) => {
    for (const leave of leaves) if (leave.after === after) y += heightOf(leave.key);
  };
  folding(null);
  for (const key of keys) {
    at.set(key, settled);
    settled += heightOf(key);
    const before = was.get(key) ?? was.get(from.get(key));
    if (before === undefined && was.size) enters.add(key);
    else {
      if (before !== undefined && Math.abs(before - y) >= SMALLEST) moves.set(key, before - y);
      y += heightOf(key);
    }
    folding(key);
  }
  return { at, moves, enters, leaves };
}

// `parts`: [{ key, el }] top to bottom. `rebuild(key)`: a row that went, drawn again to fold
// away, or null. A change draws its row under a new id in its start pose, then 30 ms later
// eases it to its end pose; once settled, a row has its own height again.
export function slide(view, collapsed, parts, from, rebuild) {
  const motion = (view.motion ??= {
    was: new Map(),
    n: new Map(),
    seq: 0,
    growing: new Map(),
    folding: new Map(),
  });
  // The icon rail and the full list place rows differently: no motion between them.
  if (motion.collapsed !== collapsed) {
    motion.was = new Map();
    motion.growing.clear();
    motion.folding.clear();
  }
  motion.collapsed = collapsed;
  const heightOf = (key) => stackHeight("agents", key) ?? AGENT_ROW;
  const built = new Map();
  const kept = (key) => {
    const el = rebuild(key);
    if (el) built.set(key, el);
    return Boolean(el);
  };
  const { at, moves, enters, leaves } = listMotion(
    motion.was,
    parts.map((part) => part.key),
    heightOf,
    { from, kept },
  );
  motion.was = at;

  const now = Date.now(),
    done = (since) => now - since > MOVE.duration + 60;
  for (const key of motion.n.keys()) if (!at.has(key)) motion.n.delete(key);
  for (const key of [...moves.keys(), ...enters]) motion.n.set(key, ++motion.seq);
  for (const key of enters) motion.growing.set(key, now);
  for (const { key, after } of leaves)
    motion.folding.set(key, { after, h: heightOf(key), n: ++motion.seq, since: now });
  for (const [key, since] of motion.growing)
    if (done(since) || !at.has(key)) motion.growing.delete(key);
  for (const [key, fold] of motion.folding)
    if (done(fold.since) || at.has(key) || (fold.after && !at.has(fold.after)))
      motion.folding.delete(key);
  if (moves.size || enters.size || leaves.length) {
    view.redrawIn?.(30);
    view.redrawIn?.(MOVE.duration + 90); // then the rows settle
  }

  const row = (key, el) => {
    const since = motion.growing.get(key);
    return div()
      .id(`mv-${key}-${motion.n.get(key) ?? 0}`)
      .flex_none()
      .relative()
      .top(moves.get(key) ?? 0)
      .spring("top", SWAP)
      .when(since !== undefined, (box) =>
        box
          .overflow_hidden()
          .h(since === now ? 0 : heightOf(key))
          .opacity(since === now ? 0 : 1)
          .transition("height", MOVE)
          .transition("opacity", FADE),
      )
      .child(el);
  };
  const out = [];
  const foldingUnder = (after) => {
    for (const [key, fold] of motion.folding) {
      if (fold.after !== after) continue;
      const el = built.get(key) ?? rebuild(key);
      if (!el) continue;
      const start = fold.since === now;
      out.push(
        div()
          .id(`fold-${key}-${fold.n}`)
          .flex_none()
          .overflow_hidden()
          .h(start ? fold.h : 0)
          .opacity(start ? 1 : 0)
          .transition("height", MOVE)
          .transition("opacity", FADE)
          .child(el),
      );
    }
  };
  foldingUnder(null);
  for (const { key, el } of parts) {
    out.push(row(key, el));
    foldingUnder(key);
  }
  return out;
}
