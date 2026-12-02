// Draws the Context panel's demo views (demo.js) and reads their text, so a view that throws
// or loses a card fails here. The tour shows the "tour" one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { demoView } from "./demo.js";
import { panel } from "./view.js";

const theme = new Proxy({}, { get: () => "#808080" });
const text = (element) => {
  const out = [];
  const walk = (child) => {
    if (typeof child === "string" || typeof child === "number") out.push(String(child));
    else for (const kid of child?.__node?.kids ?? []) walk(kid);
  };
  walk(element);
  return out.join("\n");
};

test("the tour's sample panel shows every card with its data", () => {
  const shown = text(panel(demoView("tour"), theme));
  for (const part of [
    "Next:",
    "SHOP-42",
    "Checkout test fails one run in ten",
    "Stable CI",
    "fix: back off between payment retries",
    "Needs review",
    "running",
    "ready-for-review",
    "Slack thread",
    "Checkout test fixed, backoff PR open",
    "Opened a PR with the backoff",
  ])
    assert.ok(shown.includes(part), `the tour panel shows "${part}"`);
});

test("every demo panel draws", () => {
  for (const name of ["review", "slack", "tour", "empty", "merged"])
    assert.ok(text(panel(demoView(name), theme)).length > 0, name);
});
