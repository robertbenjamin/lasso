import { test } from "node:test";
import assert from "node:assert/strict";
import { ruleText, ruleChoices, reasonOf, target } from "./inbox-rows.js";

const pr = (number, more = {}) => ({
  number,
  repo: "api",
  url: `https://github.com/o/api/pull/${number}`,
  merged: false,
  draft: false,
  ...more,
});
const member = (address, status, depth = 0) => ({
  agent: { address },
  status,
  depth,
  label: `agent ${address}`,
});
const row = (more) => ({
  root: { address: "t1" },
  members: [member("t1", "idle")],
  prs: [],
  brief: null,
  choices: [],
  ...more,
});

test("ruleText says what the rule saw", () => {
  const ci = row({
    prs: [pr(1, { ci: "FAILURE", failing: ["lint", "unit"] }), pr(2, { ci: "ERROR" })],
  });
  assert.equal(ruleText("ci", ci), "api#1: lint, unit failed. api#2: checks failed");
  const comments = row({
    prs: [pr(3, { unresolved: 1, by: [] }), pr(4, { unresolved: 2, by: ["ann", "bot"] })],
  });
  assert.equal(
    ruleText("comments", comments),
    "api#3: 1 review comment waits for an answer. api#4: 2 review comments wait for an answer (ann, bot)",
  );
  // A merged PR is no reason any more.
  assert.equal(
    ruleText("conflict", row({ prs: [pr(5, { conflict: true })] })),
    "api#5: conflicts with its base branch",
  );
  // The root alone needs no name; a child does.
  assert.equal(
    ruleText("blocked", row({ members: [member("t1", "blocked")] })),
    "Waits for an answer or a permission",
  );
  assert.equal(
    ruleText("blocked", row({ members: [member("t1", "idle"), member("t2", "blocked", 1)] })),
    "agent t2 waits for an answer or a permission",
  );
});

test("ruleChoices tell the root agent, with the PR in the text", () => {
  const [choice] = ruleChoices("conflict", row({ prs: [pr(1), pr(2, { conflict: true })] }));
  assert.equal(choice.action, "send");
  assert.equal(choice.target, "t1");
  assert.ok(choice.text.endsWith("https://github.com/o/api/pull/2"), choice.text);
  assert.deepEqual(ruleChoices("asks", row({})), []);
  assert.deepEqual(ruleChoices("ci", row({ prs: [pr(1, { ci: "SUCCESS" })] })), []);
});

test("reasonOf takes the brief's words for what an agent asks, the rule's for the rest", () => {
  const brief = { why: "Asks whether to post", status: "PR open" };
  assert.deepEqual(reasonOf(row({ reason: "asks", brief })), {
    label: "Asks you",
    color: "done",
    why: "Asks whether to post",
    status: "PR open",
    pr: null,
  });
  // A rule knows its PR better than a brief does.
  const failed = pr(1, { ci: "FAILURE", failing: ["lint"] });
  const ci = reasonOf(row({ reason: "ci", brief, prs: [pr(2), failed] }));
  assert.equal(ci.why, "api#1: lint failed");
  assert.equal(ci.pr, failed);
  // No reason in the brief: its status stands in, and is not said twice.
  const bare = reasonOf(row({ reason: "asks", brief: { why: "", status: "PR open" } }));
  assert.equal(bare.why, "PR open");
  assert.equal(bare.status, null);
});

test("target is the agent that waits, else the one a reply goes to", () => {
  const members = [member("t1", "idle"), member("t2", "done", 1), member("t3", "blocked", 1)];
  assert.equal(target(row({ members })).agent.address, "t3");
  const resting = members.slice(0, 2);
  const choices = [
    { action: "open_pr", text: "u" },
    { action: "send", target: "t1", text: "go" },
  ];
  assert.equal(target(row({ members: resting, choices })).agent.address, "t1");
  assert.equal(target(row({ members: resting })).agent.address, "t2");
  assert.equal(target(row({})).agent.address, "t1");
});
