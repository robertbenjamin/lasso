import { test } from "node:test";
import assert from "node:assert/strict";
import { listMotion, leavers } from "./motion.js";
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

test("an opened group's rows come out from under its header, fading in", () => {
  const was = listMotion(new Map(), ["group:review", "group:ship", "s1"], ROW).at;
  const { moves, enters } = listMotion(was, ["group:review", "r1", "r2", "group:ship", "s1"], ROW);
  assert.deepEqual([...enters], ["r1", "r2"]);
  assert.ok(!moves.has("r1")); // r1 starts right under the header, its place
  assert.equal(moves.get("r2"), -32); // r2 starts there too, 32 px above its place
  assert.equal(moves.get("group:ship"), -64); // the rows below make room
});

test("the first draw moves nothing", () => {
  const { moves, enters } = listMotion(new Map(), ["a", "b"], ROW);
  assert.equal(moves.size + enters.size, 0);
});

test("a folded group's rows fade out under its header; a taken-over Starting row doesn't", () => {
  const was = listMotion(new Map(), ["job:1", "group:review", "r1", "r2", "group:ship"], ROW).at;
  const at = listMotion(was, ["group:review", "group:ship", "t9"], ROW).at;
  assert.deepEqual(leavers(was, at, new Map([["t9", "job:1"]])), [
    { key: "r1", anchor: "group:review", by: 32 },
    { key: "r2", anchor: "group:review", by: 64 },
  ]);
  // Gone from the top: drawn above the row below it.
  assert.deepEqual(leavers(was, at), [
    { key: "job:1", anchor: "group:review", by: -32 },
    { key: "r1", anchor: "group:review", by: 32 },
    { key: "r2", anchor: "group:review", by: 64 },
  ]);
});
