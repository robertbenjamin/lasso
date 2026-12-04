import { test } from "node:test";
import assert from "node:assert/strict";
import { outcome } from "./prevents.js";

test("outcome: what one gh event listen run says", () => {
  assert.equal(outcome({ code: 0 }, 40000), "event");
  // Its own timeout: nothing happened.
  assert.equal(outcome({ code: 8 }, 540000), "quiet");
  // Refused at once: an account without events, an older gh, a PR on another host.
  assert.equal(outcome({ code: 1 }, 700), "refused");
  assert.equal(outcome({ code: 1 }, 120000), "failed");
  // exec itself failed (gh is not installed).
  assert.equal(outcome(null, 5), "refused");
});
