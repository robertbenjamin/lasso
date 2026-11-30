import { test } from "node:test";
import assert from "node:assert/strict";
import { attention, sectionOf, agentsTurn, mergeable } from "./rules.js";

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

test("mergeable: approved, no draft, and CI green or none", () => {
  const pr = { review: "APPROVED", draft: false, ci: "SUCCESS" };
  assert.equal(mergeable(pr), true);
  assert.equal(mergeable({ ...pr, ci: null }), true);
  assert.equal(mergeable({ ...pr, ci: "FAILURE" }), false);
  assert.equal(mergeable({ ...pr, ci: "PENDING" }), false);
  assert.equal(mergeable({ ...pr, draft: true }), false);
  assert.equal(mergeable({ ...pr, review: "REVIEW_REQUIRED" }), false);
});
