import { test } from "node:test";
import assert from "node:assert/strict";
import { listMotion } from "./motion.js";
import { inJob } from "../../lib/jobs.js";

const ROW = () => 32;

test("the first draw moves nothing", () => {
  const { moves, enters } = listMotion(new Map(), ["a", "b"], ROW);
  assert.equal(moves.size + enters.size, 0);
});

test("an opened group's rows unfold in place: the rows below are pushed, not slid", () => {
  const was = listMotion(new Map(), ["group:review", "group:ship", "s1"], ROW).at;
  const { moves, enters, at } = listMotion(
    was,
    ["group:review", "r1", "r2", "group:ship", "s1"],
    ROW,
  );
  assert.deepEqual([...enters], ["r1", "r2"]);
  assert.equal(moves.size, 0);
  assert.equal(at.get("group:ship"), 96);
});

test("a folded group's rows fold away under its header; a row that can't be drawn just goes", () => {
  const was = listMotion(new Map(), ["group:review", "r1", "r2", "group:ship"], ROW).at;
  const keys = ["group:review", "group:ship"];
  const kept = listMotion(was, keys, ROW, { kept: (key) => key !== "r2" });
  assert.deepEqual(kept.leaves, [{ key: "r1", after: "group:review" }]);
  assert.deepEqual([...kept.moves], [["group:ship", 32]]); // r2's 32 px close at once: a slide
});

test("a new agent starts at the Starting row it takes over, and glides to its group", () => {
  const was = listMotion(new Map(), ["job:1", "group:ship", "a", "b"], ROW).at;
  const { moves, leaves } = listMotion(was, ["group:ship", "a", "b", "t9"], ROW, {
    from: new Map([["t9", "job:1"]]),
    kept: () => true,
  });
  assert.equal(leaves.length, 0); // the Starting row is taken over, not folded
  assert.equal(moves.get("t9"), -96); // drawn 96 px above its place: where the Starting row was
  assert.equal(moves.get("group:ship"), 32); // the rows below the Starting row move up
});

test("a job's agent is one in the job's new folder", () => {
  const job = { dir: "/w/repo/oslo" };
  assert.ok(inJob(job, "/w/repo/oslo"));
  assert.ok(inJob(job, "/w/repo/oslo/src"));
  assert.ok(!inJob(job, "/w/repo/oslo2"));
  assert.ok(!inJob({}, "/w/repo/oslo"));
});
