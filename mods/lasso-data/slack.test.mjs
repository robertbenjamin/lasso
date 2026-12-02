import { test } from "node:test";
import assert from "node:assert/strict";
import { clipThread, slackLinks } from "./slack.js";
import { slackTs } from "./lib/shared.js";

test("clipThread keeps the start and the end of a long thread", () => {
  assert.equal(clipThread("short"), "short");
  const long = `ASK ${"x".repeat(3000)} LATEST`;
  const clipped = clipThread(long);
  assert.ok(clipped.startsWith("ASK ") && clipped.endsWith(" LATEST"));
  assert.ok(clipped.includes("\n[...]\n"));
  assert.equal(clipped.length, 500 + 1000 + "\n[...]\n".length);
});

test("slackLinks", () => {
  const text = `see https://acme.slack.com/archives/C1AB/p1793274803396029 and again
(https://acme.slack.com/archives/C1AB/p1793274803396029), a reply
https://acme.slack.com/archives/C2/p1793279999000100?thread_ts=1793270000.000200&cid=C2 and
https://example.com/archives/C3/p1793274803396029`;
  assert.deepEqual(slackLinks(text), [
    {
      url: "https://acme.slack.com/archives/C1AB/p1793274803396029",
      channel: "C1AB",
      ts: "1793274803.396029",
    },
    // A link to a reply means its thread.
    {
      url: "https://acme.slack.com/archives/C2/p1793279999000100",
      channel: "C2",
      ts: "1793270000.000200",
    },
  ]);
  assert.deepEqual(slackLinks("no links here"), []);
  assert.deepEqual(slackLinks(undefined), []);
  assert.equal(
    slackTs("https://acme.slack.com/archives/C1/p1793274803396029"),
    "1793274803.396029",
  );
});
