import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mergeable,
  threadsOf,
  threadPrs,
  threadPrint,
  attention,
  sectionOf,
  screenDialog,
  screenLines,
  threadTickets,
  agentsTurn,
} from "./threads.js";

const agent = (address, parent, more = {}) => ({
  address,
  parent,
  created_ms: 1,
  turn: 1,
  status: "idle",
  ...more,
});
const shape = (threads) =>
  threads.map((members) => members.map((m) => `${m.agent.address}@${m.depth}`));

test("threadsOf", () => {
  assert.deepEqual(threadsOf([]), []);
  // A grandchild, a child listed before its parent, and a child whose parent is gone.
  const agents = [
    agent("kid2", "root"),
    agent("root"),
    agent("kid1", "root"),
    agent("grand", "kid1"),
    agent("orphan", "closed"),
    agent("self", "self"),
  ];
  assert.deepEqual(shape(threadsOf(agents)), [
    ["root@0", "kid2@1", "kid1@1", "grand@2"],
    ["orphan@0"],
    ["self@0"],
  ]);
});

test("threadPrs", () => {
  const prs = [
    { url: "u1", branch: "feat-a", repo: "api", merged: false },
    { url: "u2", branch: "feat-b", repo: "web", merged: true },
  ];
  const members = threadsOf([agent("root"), agent("kid", "root")])[0];
  const paneOf = new Map([["root", { branch: "feat-a", cwd: "/x/.herdr/worktrees/api/feat-a" }]]);
  // The kid has no pane (parked): its PR comes from its session. A PR found twice counts once.
  const sessionPrs = { kid: { urls: ["u2", "u1", "unknown"] } };
  assert.deepEqual(
    threadPrs(members, paneOf, prs, sessionPrs).map((pr) => pr.url),
    ["u1", "u2"],
  );
  assert.deepEqual(threadPrs(members, new Map(), [], undefined), []);
});

test("threadPrint", () => {
  const members = (status, turn = 1) => threadsOf([agent("root", null, { status, turn })])[0];
  const pr = { url: "u1", ci: "SUCCESS", review: null, draft: false, merged: false };
  const print = threadPrint(members("done"), [pr]);
  // Looking at a done agent makes it idle: the brief stays fresh.
  assert.equal(threadPrint(members("idle"), [pr]), print);
  assert.notEqual(threadPrint(members("working"), [pr]), print);
  assert.notEqual(threadPrint(members("idle", 2), [pr]), print);
  assert.notEqual(threadPrint(members("idle"), [{ ...pr, ci: "FAILURE" }]), print);
  assert.notEqual(threadPrint(members("idle"), []), print);
  // A new reply in a linked Slack thread changes its mark.
  assert.equal(threadPrint(members("idle"), [pr], ""), print);
  assert.notEqual(threadPrint(members("idle"), [pr], "url@12.3"), print);
  // A new review comment only moves the PR's time.
  assert.notEqual(threadPrint(members("idle"), [{ ...pr, updated: 5 }]), print);
});

test("attention", () => {
  const open = { merged: false, draft: false, ci: "SUCCESS", review: null };
  const why = (statuses, prs = [], brief = null) => attention({ statuses, prs, brief });
  assert.equal(why([]), null);
  assert.equal(why(["idle"]), null);
  assert.equal(why(["working", "blocked"]), "blocked");
  // A working thread is still moving: its red CI or finished child is not yours yet.
  assert.equal(why(["working", "done"], [{ ...open, ci: "FAILURE" }]), null);
  assert.equal(why(["idle"], [{ ...open, ci: "FAILURE" }]), "ci");
  assert.equal(why(["idle"], [{ ...open, ci: "FAILURE", merged: true }]), null);
  assert.equal(why(["idle"], [{ ...open, review: "CHANGES_REQUESTED" }]), "changes");
  assert.equal(why(["idle"], [{ ...open, conflict: true, unresolved: 2 }]), "conflict");
  assert.equal(why(["idle"], [{ ...open, unresolved: 2 }], { needsYou: true }), "comments");
  assert.equal(why(["working"], [{ ...open, unresolved: 2 }]), null);
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", conflict: true }]), "conflict");
  assert.equal(why(["idle"], [], { needsYou: true }), "asks");
  // A brief that is not sure does not claim you: it shows as a maybe, after the sure things.
  assert.equal(why(["idle"], [], { needsYou: true, sure: false }), "maybe");
  assert.equal(
    why(["idle"], [{ ...open, review: "APPROVED" }], { needsYou: true, sure: false }),
    "ready",
  );
  assert.equal(why(["done"], [], { needsYou: false }), null);
  // A brief may think an agent stopped midway. That guess is not a reason to call you.
  assert.equal(why(["idle"], [], { needsYou: false, ball: "agents" }), null);
  assert.equal(why(["done"]), "done");
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED" }]), "ready");
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", ci: null }]), "ready");
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", ci: "PENDING" }]), null);
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", draft: true }]), null);
});

test("sectionOf", () => {
  const merged = { merged: true };
  const open = { merged: false, draft: false };
  const section = (statuses, prs, reason = null, ball) =>
    sectionOf({ statuses, prs, reason, brief: ball ? { ball } : null });
  assert.equal(section(["working"], [], "blocked"), "needs");
  assert.equal(section(["working"], [merged]), "working");
  assert.equal(section(["idle"], [merged]), "done");
  assert.equal(section(["idle"], [merged, open]), "waiting");
  assert.equal(section(["idle"], [{ ...open, draft: true }]), "quiet");
  assert.equal(section(["idle"], []), "quiet");
  assert.equal(section(["idle"], [], null, "others"), "waiting");
  assert.equal(section(["idle"], [], null, "nobody"), "done");
  // An open PR waits for someone, whatever the brief says.
  assert.equal(section(["idle"], [open], null, "nobody"), "waiting");
});

test("screenDialog", () => {
  const permission = `● Bash(npm run db:migrate)

──────────────────────────────
 Bash command
   npm run db:migrate
   Run the migrations

 Do you want to proceed?
 ❯ 1. Yes
   2. Yes, and don't ask again for npm run db:migrate
   3. No, and tell Claude what to do differently (esc)`;
  assert.deepEqual(screenDialog(permission), {
    question: [
      "Bash command",
      "npm run db:migrate",
      "Run the migrations",
      "Do you want to proceed?",
    ],
    options: [
      { label: "Yes", note: "", keys: ["1"] },
      { label: "Yes, and don't ask again for npm run db:migrate", note: "", keys: ["2"] },
      { label: "No, and tell Claude what to do differently", note: "", keys: ["3"] },
    ],
  });
  // A question with notes, under an answer that holds a numbered list of its own. The cursor
  // is on 2, and the options that need typing are left out.
  const question = `1. First finding
2. Second finding
────────────
←  ☐ 1/3 · medium  ✔ Submit  →
│ The flags are ignored.
│ Fix it?
  1. Fix as suggested
     Both hooks also read the dir
     from the flag. Adds tests.
❯ 2. Skip
     Leave the code as it is.
  3. Type something.
────────────
  4. Chat about this
Enter to select · Esc to cancel`;
  assert.deepEqual(screenDialog(question), {
    question: ["←  ☐ 1/3 · medium  ✔ Submit  →", "The flags are ignored.", "Fix it?"],
    options: [
      {
        label: "Fix as suggested",
        note: "Both hooks also read the dir from the flag. Adds tests.",
        keys: ["1"],
      },
      { label: "Skip", note: "Leave the code as it is.", keys: ["2"] },
    ],
  });
  assert.equal(screenDialog("Done:\n1. Fixed the test\n2. Opened the PR"), null);
  assert.equal(screenDialog("❯ 2. Skip\n  3. More"), null);
  assert.equal(screenDialog(""), null);
});

test("threadTickets", () => {
  const members = threadsOf([agent("root"), agent("kid", "root"), agent("other", "root")])[0];
  const paneOf = new Map([
    ["root", { tab: "tab1", branch: "main" }],
    ["kid", { tab: "tab2", branch: "abc-12-fix-the-login" }],
    ["other", { tab: "tab3", branch: "me/ABC-12" }],
  ]);
  const titles = { tab1: { ticket: "ABC-7" }, other: { ticket: null } };
  const prs = [{ title: "fix: ABC-9 Remove the flag" }, { title: "feat: utf-8 names" }, {}];
  // The same ticket on two branches counts once; a word like "utf-8" is no ticket.
  assert.deepEqual(threadTickets(members, paneOf, prs, titles), ["ABC-7", "ABC-12", "ABC-9"]);
  assert.deepEqual(threadTickets(members, new Map(), []), []);
  // A branch that only holds a version or a date is no ticket.
  const loose = new Map([["root", { branch: "release-2024-10" }]]);
  assert.deepEqual(threadTickets(members.slice(0, 1), loose, []), []);
});

test("agentsTurn", () => {
  const minute = 60000;
  const now = 100 * minute;
  const turn = (more) => agentsTurn({ now, briefed: true, restedAt: 0, ...more });
  assert.equal(turn({}), null);
  // You answered: the thread is the agent's, while its old brief still stands.
  assert.equal(turn({ sentAt: now - minute, briefAt: now - 5 * minute }), "answered");
  // Its agent worked and a new brief came in after your answer: yours again, if it says so.
  assert.equal(turn({ sentAt: now - 5 * minute, briefAt: now - minute }), null);
  // A blocked agent shows a new dialog after your answer: the next question is yours.
  assert.equal(turn({ sentAt: now - minute, screenAt: now - 1000 }), null);
  assert.equal(turn({ sentAt: now - minute, screenAt: now - 2 * minute }), "answered");
  // An answer nothing came of stops holding the thread back.
  assert.equal(turn({ sentAt: now - 16 * minute }), null);
  // Just came to rest with no brief yet: wait for the brief, do not flash "finished".
  assert.equal(turn({ briefed: false, restedAt: now - 30000 }), "settling");
  assert.equal(turn({ briefed: false, restedAt: now - 2 * minute }), null);
  assert.equal(turn({ briefed: false }), null);
});

test("screenDialog reads a plain list with a cursor, and how to reach each option", () => {
  const trust = `
────────────────────────────────────────────────────────────
 Accessing workspace:

 /tmp/some/folder

 Quick safety check: Is this a project you created or one you trust?

 Security guide

 ❯ No, exit
   Yes, I trust this folder

 Enter to confirm · Esc to cancel`;
  assert.deepEqual(screenDialog(trust), {
    question: [
      "Accessing workspace:",
      "/tmp/some/folder",
      "Quick safety check: Is this a project you created or one you trust?",
      "Security guide",
    ],
    options: [
      { label: "No, exit", note: "", keys: ["enter"] },
      { label: "Yes, I trust this folder", note: "", keys: ["down", "enter"] },
    ],
  });
  // The cursor in the middle: the options above it are reached with "up".
  const middle = "Pick one\n   First\n ❯ Second\n   Third\n";
  assert.deepEqual(
    screenDialog(middle).options.map((option) => option.keys),
    [["up", "enter"], ["enter"], ["down", "enter"]],
  );
  // A prompt line alone is no dialog.
  assert.equal(screenDialog("some output\n❯ typed text"), null);
});

test("screenLines drops rules and blank rows", () => {
  assert.deepEqual(screenLines("a\n\n────────\n  b  \n│ c\n", 8), ["a", "b", "c"]);
  assert.deepEqual(screenLines("1\n2\n3", 2), ["2", "3"]);
});

test("mergeable: approved, no draft, and CI green or none", () => {
  const pr = { review: "APPROVED", draft: false, ci: "SUCCESS" };
  assert.equal(mergeable(pr), true);
  assert.equal(mergeable({ ...pr, ci: null }), true);
  assert.equal(mergeable({ ...pr, ci: "FAILURE" }), false);
  assert.equal(mergeable({ ...pr, ci: "PENDING" }), false);
  assert.equal(mergeable({ ...pr, draft: true }), false);
  assert.equal(mergeable({ ...pr, review: "REVIEW_REQUIRED" }), false);
});
