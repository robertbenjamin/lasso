import { test } from "node:test";
import assert from "node:assert/strict";
import { parseBrief, briefDue, briefInput, answerEnd, ownBrief, BRIEF_VERSION } from "./briefs.js";

const thread = { addresses: ["t1", "t2"], prUrls: ["https://github.com/o/r/pull/1"] };

test("parseBrief", () => {
  const answer = `Here you go:
\`\`\`json
{"status": "PR open, waiting for your go.", "ball": "you", "why": "Asks whether to post.",
 "facts": ["CI is green.", "", 7, "Two reviewers approved", "The channel has 40 people", "A fourth fact"],
 "choices": [
  {"label": "Go", "action": "send", "target": "t1", "text": " go "},
  {"label": "Other thread", "action": "send", "target": "t9", "text": "hi"},
  {"label": "Merge", "action": "merge", "target": "t1", "text": "merge it"},
  {"label": "No text", "action": "send", "target": "t1", "text": ""},
  {"label": "Look", "action": "open_pr", "text": "https://github.com/o/r/pull/1"},
  {"label": "Elsewhere", "action": "open_pr", "text": "https://evil.example/pull/1"},
  {"label": "Second", "action": "send", "target": "t2", "text": "ok"},
  {"label": "Fourth", "action": "send", "target": "t2", "text": "too many"}
 ]}
\`\`\``;
  assert.deepEqual(parseBrief(answer, thread), {
    status: "PR open, waiting for your go",
    ball: "you",
    needsYou: true,
    sure: true,
    facts: ["CI is green", "Two reviewers approved", "The channel has 40 people"],
    why: "Asks whether to post",
    choices: [
      { label: "Go", action: "send", target: "t1", text: "go" },
      { label: "Look", action: "open_pr", text: "https://github.com/o/r/pull/1" },
      { label: "Second", action: "send", target: "t2", text: "ok" },
    ],
  });
  // Not yours: the reason stays (who it waits for), the replies go.
  assert.deepEqual(
    parseBrief(
      '{"status":"PR in review","ball":"others","why":"Waits for a review.","choices":[{"label":"Go","action":"send","target":"t1","text":"go"}]}',
      thread,
    ),
    {
      status: "PR in review",
      ball: "others",
      needsYou: false,
      sure: true,
      facts: [],
      why: "Waits for a review",
      choices: [],
    },
  );
  assert.deepEqual(parseBrief('{"status":"All merged","ball":"nobody","why":"x"}', thread), {
    status: "All merged",
    ball: "nobody",
    needsYou: false,
    sure: true,
    facts: [],
    why: "",
    choices: [],
  });
  assert.deepEqual(parseBrief('{"status":"Fine","ball":"you","choices":"none"}', thread), {
    status: "Fine",
    ball: "you",
    needsYou: true,
    sure: true,
    facts: [],
    why: "",
    choices: [],
  });
  for (const bad of [
    "",
    "no json here",
    "{broken",
    '{"ball":"you"}',
    '{"status":"x","ball":"me"}',
    '{"status":"x","needsYou":true}',
    "[1]",
    "null",
  ])
    assert.equal(parseBrief(bad, thread), null, bad);
});

test("briefDue", () => {
  const root = { created_ms: 5 };
  const old = { created: 5, print: "p", v: BRIEF_VERSION, at: 1000 };
  const due = (saved, print = "p", statuses = ["idle"], now = 2000) =>
    briefDue(saved, root, print, statuses, now);
  assert.equal(due(null), true);
  assert.equal(due(old), false);
  assert.equal(due(old, "changed"), true);
  // The address went to a new agent.
  assert.equal(due({ ...old, created: 4 }), true);
  assert.equal(due({ ...old, v: BRIEF_VERSION - 1 }), true);
  assert.equal(due(null, "p", ["idle", "working"]), false);
  assert.equal(due({ ...old, failed: true }), false);
  assert.equal(due({ ...old, failed: true }, "p", ["idle"], 1000 + 5 * 60000), true);
});

test("briefInput", () => {
  const members = [
    { agent: { address: "t1", status: "done", name: 'the "lead"' }, depth: 0 },
    { agent: { address: "t2", status: "blocked", parent: "t1" }, depth: 1 },
    { agent: { address: "t3", status: "idle", parent: "t1" }, depth: 1 },
  ];
  const sessions = [{ prompts: ["do\nit"], answers: ["first", "Done.\nSay go."] }, null, null];
  const screens = { t2: { text: "Do you want to proceed?\n❯ 1. Yes" } };
  const prs = [
    { url: "u1", title: 'fix: "x"', merged: false, draft: true, ci: null, review: null },
  ];
  assert.equal(
    briefInput(members, sessions, screens, prs),
    `<thread>
<agent address="t1" status="idle" name="the "lead"">
<asked>
do
it
</asked>
<said>
Done.
Say go.
</said>
</agent>
<agent address="t2" status="blocked" parent="t1">
<screen>
Do you want to proceed?
❯ 1. Yes
</screen>
</agent>
<pr url="u1" title="fix: 'x'" state="draft" ci="none" review="none"/>
</thread>`,
  );
  // The brief before this one goes in last, so the next one stays steady.
  const before = { status: 'PR "x" open', ball: "others", why: "Waits for a review" };
  assert.ok(
    briefInput(members, sessions, screens, prs, before).endsWith(
      `<previous status="PR 'x' open" ball="others" why="Waits for a review"/>\n</thread>`,
    ),
  );
  assert.ok(!briefInput(members, sessions, screens, prs, { failed: true }).includes("<previous"));
  // The thread's tickets go in after its PRs.
  const tickets = [
    { id: "ABC-1", title: 'Fix "x"', state: "In Progress", blockedBy: ["ABC-2 (In Review)"] },
    { id: "ABC-3", title: "Later", state: "Todo", blockedBy: [] },
  ];
  assert.ok(
    briefInput(members, sessions, screens, prs, null, tickets).endsWith(
      `<ticket id="ABC-1" title="Fix 'x'" state="In Progress" blocked_by="ABC-2 (In Review)"/>
<ticket id="ABC-3" title="Later" state="Todo"/>
</thread>`,
    ),
  );
  // A linked Slack thread goes in after the tickets.
  const slack = [
    { url: "https://acme.slack.com/archives/C1/p1", text: "ann: ship today?\nbo: yes" },
  ];
  assert.ok(
    briefInput(members, sessions, screens, prs, null, [], slack).endsWith(
      `<slack url="https://acme.slack.com/archives/C1/p1">
ann: ship today?
bo: yes
</slack>
</thread>`,
    ),
  );
  // Nothing said or shown yet: no brief.
  assert.equal(briefInput(members, [null, null, null], {}, prs), null);
  // The top agent's answer goes in whole; a very long one keeps its end. A child's answer
  // is its end only.
  const long = { prompts: [], answers: [`START ${"x".repeat(12000)} the end`] };
  const short = { prompts: [], answers: [`Line one\n\n\n\nLine two   \nthe end`] };
  const pair = [
    { agent: { address: "t1", status: "idle" }, depth: 0 },
    { agent: { address: "t2", status: "idle", parent: "t1" }, depth: 1 },
  ];
  const both = briefInput(pair, [long, long], {}, []);
  const [top, child] = both.split("</agent>").map((part) => part.length);
  assert.ok(top > 8000 && top < 8200, String(top));
  assert.ok(child > 1500 && child < 1700, String(child));
  assert.ok(!both.includes("START") && both.includes("the end\n</said>"));
  assert.ok(
    briefInput(pair, [short, null], {}, []).includes(
      "<said>\nLine one\n\nLine two\nthe end\n</said>",
    ),
  );
});

test("answerEnd", () => {
  assert.equal(answerEnd(undefined), "");
  assert.equal(answerEnd("short"), "short");
  // Cut inside a paragraph, with a new one close by: it starts there.
  assert.equal(
    answerEnd(`${"a".repeat(50)} tail of one\n\nSecond.\n\nThird?`, 30),
    "Second.\n\nThird?",
  );
  // No break near the cut: it starts at the next whole word.
  assert.equal(answerEnd(`${"x".repeat(40)} last words here`, 20), "last words here");
});

test("ownBrief turns an agent's own status into a brief", () => {
  const decide = ownBrief(
    "Found it.\n\n---\n**Decide:** Which fix?\n- Fails 1 run in 40\n1. Mock the clock\n2. Rewrite the helper",
    "t1",
  );
  assert.deepEqual(decide, {
    own: true,
    status: "Which fix?",
    ball: "you",
    needsYou: true,
    why: "Which fix?",
    facts: ["Fails 1 run in 40"],
    choices: [
      { label: "Mock the clock", action: "send", target: "t1", text: "Option 1: Mock the clock" },
      {
        label: "Rewrite the helper",
        action: "send",
        target: "t1",
        text: "Option 2: Rewrite the helper",
      },
    ],
  });
  const waiting = ownBrief("**Waiting:** CI on the PR", "t1");
  assert.deepEqual(
    [waiting.ball, waiting.needsYou, waiting.why],
    ["others", false, "CI on the PR"],
  );
  const done = ownBrief("**Done:** PR merged", "t1");
  assert.deepEqual([done.ball, done.why, done.status], ["nobody", "", "PR merged"]);
  assert.equal(ownBrief("**Need input:** the staging key", "t1").needsYou, true);
  assert.equal(ownBrief("No status here.", "t1"), null);
});
