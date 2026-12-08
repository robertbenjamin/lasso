import { test } from "node:test";
import assert from "node:assert/strict";
import { autoKind, unread, openSubs } from "./work.js";

test("a tab has no kind until its agent's first prompt is read", () => {
  const agent = { address: "t1", created_ms: 5 };
  assert.equal(unread(agent, {}), true);
  assert.equal(unread(agent, { t1: { created: 5, start: null } }), true);
  // An older agent's links at the same address are not this agent's.
  assert.equal(unread(agent, { t1: { created: 4, start: [] } }), true);
  assert.equal(unread(agent, { t1: { created: 5, start: [] } }), false);
  assert.equal(unread({ address: "box/t1", created_ms: 5 }, {}), false);

  assert.equal(autoKind({ waiting: true }).id, "auto");
  assert.equal(autoKind({ waiting: false }).id, "side");
  assert.equal(autoKind({ reviewing: true, shipping: true, waiting: true }).id, "review");
  assert.equal(autoKind({ shipping: true, waiting: true }).id, "ship");
});

test("a folded sub-agent hides its own sub-agents, at any depth, and keeps its siblings", () => {
  const sub = (address, parent) => ({ terminal: { address, parent }, lines: [] });
  const subs = [sub("b", "a"), sub("c", "b"), sub("d", "c"), sub("e", "a")];
  const shown = (folded) => openSubs(subs, new Set(folded)).map((s) => s.terminal.address);
  assert.deepEqual(shown([]), ["b", "c", "d", "e"]);
  assert.deepEqual(shown(["b"]), ["b", "e"]);
  assert.deepEqual(shown(["c"]), ["b", "c", "e"]);
  const kids = new Map(
    openSubs(subs, new Set()).map((s) => [
      s.terminal.address,
      s.kids.map((k) => k.terminal.address),
    ]),
  );
  assert.deepEqual(kids.get("b"), ["c", "d"]);
  assert.deepEqual(kids.get("e"), []);
});
