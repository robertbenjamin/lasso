import { test } from "node:test";
import assert from "node:assert/strict";
import { holdStill } from "./order.js";

const item = (address, kind, state, seq) => ({ agent: { address, kind, seq, space: "s" }, state });
const byKind = { byKind: true, order: (x, y) => x.kind - y.kind };
const addresses = (items) => items.map((entry) => entry.agent.address);

test("by kind: kinds in order, in a kind the agent that needs you first, then the newest", () => {
  globalThis.window = { mouse_position: () => null };
  const items = [item("a", 1, "idle", 1), item("b", 0, "idle", 2), item("c", 1, "blocked", 3)];
  holdStill({}, items, byKind, false);
  assert.deepEqual(addresses(items), ["b", "c", "a"]);
});

test("under the pointer the order and the sections hold still, and move once it leaves", () => {
  const view = { listBounds: { x: 0, y: 0, width: 10, height: 10 } };
  const byPriority = { byKind: false };
  globalThis.window = { mouse_position: () => ({ x: 5, y: 5 }) };
  holdStill(view, [item("a", 0, "working", 1), item("b", 0, "idle", 2)], byPriority, true);

  const later = [item("b", 0, "blocked", 2), item("a", 0, "working", 1)];
  holdStill(view, later, byPriority, true);
  assert.deepEqual(addresses(later), ["a", "b"]);
  assert.equal(later[1].state, "idle");

  globalThis.window = { mouse_position: () => null };
  const after = [item("b", 0, "blocked", 2), item("a", 0, "working", 1)];
  holdStill(view, after, byPriority, true);
  assert.deepEqual(addresses(after), ["b", "a"]);
  assert.equal(after[0].state, "blocked");
});
