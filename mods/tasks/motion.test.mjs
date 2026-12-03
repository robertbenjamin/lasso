import { test } from "node:test";
import assert from "node:assert/strict";
import { listMotion } from "./motion.js";
import { inJob } from "../../lib/jobs.js";

const ROW = () => 32;

test("rows that keep their place don't move; a new row on top pushes the rest down", () => {
  const first = listMotion(new Map(), ["a", "b"], ROW);
  assert.equal(first.moves.size, 0);
  const next = listMotion(first.at, ["new", "a", "b"], ROW);
  assert.deepEqual(
    [...next.moves],
    [
      ["a", -32],
      ["b", -32],
    ],
  );
});

test("a new agent starts at the Starting row it takes over, and glides to its group", () => {
  const was = listMotion(new Map(), ["job:1", "group:ship", "a", "b"], ROW).at;
  const { moves } = listMotion(
    was,
    ["group:ship", "a", "b", "t9"],
    ROW,
    new Map([["t9", "job:1"]]),
  );
  assert.equal(moves.get("t9"), -96); // drawn 96 px above its place: where the Starting row was
  assert.equal(moves.get("group:ship"), 32); // everything below the Starting row moves up
});

test("a job's agent is one in the job's new folder", () => {
  const job = { dir: "/w/repo/oslo" };
  assert.ok(inJob(job, "/w/repo/oslo"));
  assert.ok(inJob(job, "/w/repo/oslo/src"));
  assert.ok(!inJob(job, "/w/repo/oslo2"));
  assert.ok(!inJob({}, "/w/repo/oslo"));
});
