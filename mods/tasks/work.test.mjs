import { test } from "node:test";
import assert from "node:assert/strict";
import { autoKind, unread } from "./work.js";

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
