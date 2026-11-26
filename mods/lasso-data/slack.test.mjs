import { test } from "node:test";
import assert from "node:assert/strict";
import { clipThread } from "./slack.js";

test("clipThread keeps the start and the end of a long thread", () => {
  assert.equal(clipThread("short"), "short");
  const long = `ASK ${"x".repeat(3000)} LATEST`;
  const clipped = clipThread(long);
  assert.ok(clipped.startsWith("ASK ") && clipped.endsWith(" LATEST"));
  assert.ok(clipped.includes("\n[...]\n"));
  assert.equal(clipped.length, 500 + 1000 + "\n[...]\n".length);
});
