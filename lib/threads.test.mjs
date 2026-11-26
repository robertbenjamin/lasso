import { test } from "node:test";
import assert from "node:assert/strict";
import {
  threadsOf,
  threadPrs,
  threadPrint,
  attention,
  sectionOf,
  screenOptions,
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
  assert.equal(why(["idle"], [], { needsYou: true }), "asks");
  assert.equal(why(["done"], [], { needsYou: false }), null);
  assert.equal(why(["done"]), "done");
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED" }]), "ready");
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", ci: null }]), "ready");
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", ci: "PENDING" }]), null);
  assert.equal(why(["idle"], [{ ...open, review: "APPROVED", draft: true }]), null);
});

test("sectionOf", () => {
  const merged = { merged: true };
  assert.equal(sectionOf({ statuses: ["working"], prs: [], reason: "blocked" }), "needs");
  assert.equal(sectionOf({ statuses: ["working"], prs: [merged], reason: null }), "working");
  assert.equal(sectionOf({ statuses: ["idle"], prs: [merged], reason: null }), "finished");
  assert.equal(sectionOf({ statuses: ["idle"], prs: [merged, {}], reason: null }), "quiet");
  assert.equal(sectionOf({ statuses: ["idle"], prs: [], reason: null }), "quiet");
});

test("screenOptions", () => {
  const permission = `Do you want to proceed?
❯ 1. Yes
  2. Yes, and don't ask again for npm run db:migrate
  3. No, and tell Claude what to do differently (esc)`;
  assert.deepEqual(screenOptions(permission), [
    { key: "1", label: "Yes" },
    { key: "2", label: "Yes, and don't ask again for npm run db:migrate" },
    { key: "3", label: "No, and tell Claude what to do differently" },
  ]);
  // A question, under an answer that holds a numbered list of its own. The cursor is on 2.
  const question = `1. First finding
2. Second finding
│ Fix it?
  1. Fix as suggested
     Both hooks also read the dir
❯ 2. Skip
  3. Type something.
────────
  4. Chat about this
Enter to select`;
  assert.deepEqual(screenOptions(question), [
    { key: "1", label: "Fix as suggested" },
    { key: "2", label: "Skip" },
  ]);
  assert.deepEqual(screenOptions("Done:\n1. Fixed the test\n2. Opened the PR"), []);
  assert.deepEqual(screenOptions("❯ 2. Skip\n  3. More"), []);
  assert.deepEqual(screenOptions(""), []);
});
