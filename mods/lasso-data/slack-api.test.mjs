import { test } from "node:test";
import assert from "node:assert/strict";
import { threadText } from "./slack-api.js";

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
