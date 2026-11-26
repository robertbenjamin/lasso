import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHandoff } from "./handoff.js";

test("parseHandoff reads the block an answer ends with", () => {
  const answer = `I found the cause: the test reads the clock twice.

**Decide:** this line is from the middle of an earlier answer part

More text.

---

**Decide:** Which fix for the flaky \`checkout\` test?
- Fails about 1 run in 40 on CI
- (a) is 6 lines, (b) is 120 lines in 14 files

1. Mock the clock in this test (recommended)
2) Rewrite the retry helper
`;
  assert.deepEqual(parseHandoff(answer), {
    kind: "decide",
    text: "Which fix for the flaky `checkout` test?",
    facts: ["Fails about 1 run in 40 on CI", "(a) is 6 lines, (b) is 120 lines in 14 files"],
    options: ["Mock the clock in this test (recommended)", "Rewrite the retry helper"],
  });
});

test("parseHandoff: the other kinds, and what is no block", () => {
  assert.deepEqual(parseHandoff("Pushed.\n\n**Waiting:** CI on `api#12`, then a review"), {
    kind: "waiting",
    text: "CI on `api#12`, then a review",
    facts: [],
    options: [],
  });
  assert.equal(parseHandoff("**done:**  PR merged, nothing open  ").kind, "done");
  assert.equal(parseHandoff("**Need input:** I need the staging API key").kind, "input");
  // One option is no choice: it is a question to answer in your own words.
  const one = parseHandoff("**Decide:** Ship it?\n1. Yes");
  assert.deepEqual([one.kind, one.options], ["input", []]);
  // No block, a label with nothing after it, or a block far above the end.
  assert.equal(parseHandoff("All done, PR is open."), null);
  assert.equal(parseHandoff("**Done:**"), null);
  assert.equal(parseHandoff(`**Done:** early\n${"more text\n".repeat(20)}`), null);
  assert.equal(parseHandoff(undefined), null);
});
