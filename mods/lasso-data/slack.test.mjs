import { test } from "node:test";
import assert from "node:assert/strict";
import { clipThread, connectorThread } from "./slack.js";

test("clipThread keeps the start and the end of a long thread", () => {
  assert.equal(clipThread("short"), "short");
  const long = `ASK ${"x".repeat(3000)} LATEST`;
  const clipped = clipThread(long);
  assert.ok(clipped.startsWith("ASK ") && clipped.endsWith(" LATEST"));
  assert.ok(clipped.includes("\n[...]\n"));
  assert.equal(clipped.length, 500 + 1000 + "\n[...]\n".length);
});

test("connectorThread marks a thread by its count of messages", () => {
  const one = connectorThread("ann: ship today?\nbo: yes\n");
  assert.equal(one.text, "ann: ship today?\nbo: yes");
  assert.equal(one.latest, "messages2");
  // The same thread copied with other spacing is not a new reply; a third message is.
  assert.equal(connectorThread("ann: ship  today?\n\nbo: yes").latest, "messages2");
  assert.equal(connectorThread("ann: ship today?\nbo: yes\nann: done").latest, "messages3");
});
