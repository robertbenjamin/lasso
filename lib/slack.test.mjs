import { test } from "node:test";
import assert from "node:assert/strict";
import { slackTs, slackLinks, threadText } from "./slack.js";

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

test("threadText", () => {
  const answer = {
    ok: true,
    messages: [
      { user: "U1", text: "Can we\nship today?", ts: "10.1" },
      { user_name: "ann", text: "Yes,  after the fix", ts: "11.2" },
      { text: "", ts: "12.3" },
    ],
  };
  assert.deepEqual(threadText(answer), {
    text: "U1: Can we ship today?\nann: Yes, after the fix\nsomeone: ",
    latest: "12.3",
  });
  assert.equal(threadText({ ok: false, error: "not_in_channel" }), null);
  assert.equal(threadText({ ok: true, messages: [] }), null);
  assert.equal(threadText(null), null);
});
