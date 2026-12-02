import { test } from "node:test";
import assert from "node:assert/strict";
import { threadsOf, threadPrs, threadPrint } from "./threads.js";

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

test("threadPrs: each member's PR (lib/links.js) from your PR list, each once", () => {
  const url = (repo, n) => `https://github.com/acme/${repo}/pull/${n}`;
  const prs = [{ url: url("api", 1) }, { url: url("web", 2) }];
  const linked = (address, parent, pr) => agent(address, parent, { labels: { "link.pr": pr } });
  const members = threadsOf([
    linked("root", undefined, url("api", 1)),
    linked("kid", "root", url("API", 1)),
    linked("kid2", "root", url("web", 2)),
    linked("kid3", "root", url("other", 9)),
  ])[0];
  assert.deepEqual(
    threadPrs(members, prs).map((pr) => pr.url),
    [url("api", 1), url("web", 2)],
  );
  assert.deepEqual(threadPrs(members, []), []);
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
  assert.notEqual(threadPrint(members("idle"), [{ ...pr, conflict: true }]), print);
});
