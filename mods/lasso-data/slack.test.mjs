import { test } from "node:test";
import assert from "node:assert/strict";
import { clipThread, upToDate, slackLinks } from "./slack.js";
import { connectorThread } from "./lib/shared.js";
import { slackTs } from "./lib/shared.js";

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
  // Where the thread is: its own first line, not a message.
  const placed = connectorThread("in: #deploys\nann: ship today?\nbo: yes");
  assert.deepEqual(
    [placed.where, placed.text, placed.latest],
    ["#deploys", "ann: ship today?\nbo: yes", "messages2"],
  );
  assert.equal(one.where, null);
});

test("the connector is asked only for a brief Haiku makes, a free read every 2 minutes", () => {
  const min = 60000;
  // Nothing read yet: read, in both modes.
  assert.equal(upToDate(undefined, false, 0), false);
  // A connector read stands for free reads, however old: no Haiku call to see a new reply.
  const viaConnector = { via: "connector", at: 0 };
  assert.equal(upToDate(viaConnector, false, 60 * min), true);
  // For a brief Haiku makes, it is asked again after 10 minutes.
  assert.equal(upToDate(viaConnector, true, 9 * min), true);
  assert.equal(upToDate(viaConnector, true, 10 * min), false);
  // A free read is done again after 2 minutes, and always when the connector may be asked.
  const free = { via: "transcript", at: 0 };
  assert.equal(upToDate(free, false, 1 * min), true);
  assert.equal(upToDate(free, false, 2 * min), false);
  assert.equal(upToDate(free, true, 0), false);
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
