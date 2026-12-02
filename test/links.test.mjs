// lib/links.js decides each agent's ticket, PR and Slack thread for the Context panel, the
// sidebar and the Inbox; bin/herdr-link sets one by hand, as a terminal label.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parse, startLinks, slotOf, detectLinks, linksOf } from "../lib/links.js";

test("parse and startLinks read Linear, GitHub and Slack links", () => {
  assert.deepEqual(parse("https://linear.app/acme/issue/abc-4399/drop-tables"), {
    kind: "issue",
    key: "ABC-4399",
    url: "https://linear.app/acme/issue/abc-4399",
  });
  assert.equal(parse("https://github.com/acme/Data/pull/7750/files").key, "acme/data#7750");
  assert.equal(
    parse("https://github.com/acme/data/pull/7750/files").url,
    "https://github.com/acme/data/pull/7750",
  );
  assert.equal(
    parse("https://acme.slack.com/archives/C0123ABCD/p1793370325995259").at,
    1793370325000,
  );
  assert.equal(
    parse("https://linear.app/acme/document/cleanup-backlog-3f2a9c1d8e7b").title,
    "Cleanup backlog",
  );
  assert.equal(parse("https://example.com/x"), null);

  // "/some-command ABC-4601": a bare ID; a URL and its own ID count once; lowercase "utf-8" is no ticket.
  assert.deepEqual(
    startLinks("<command-args>ABC-4601</command-args>").map((l) => l.key),
    ["ABC-4601"],
  );
  const s = startLinks(
    "https://linear.app/acme/issue/ABC-4399 . PR 2 of 2, see https://acme.slack.com/archives/C1/p1793370325995259 and ABC-4399, utf-8",
  );
  assert.deepEqual(
    s.map((l) => l.kind),
    ["issue", "slack"],
  );
});

test("slotOf says which slot a link goes in", () => {
  assert.equal(slotOf("https://linear.app/acme/issue/ABC-1/x"), "ticket");
  assert.equal(slotOf("ABC-1"), "ticket");
  assert.equal(slotOf("https://github.com/acme/api/pull/7"), "pr");
  assert.equal(slotOf("https://acme.slack.com/archives/C1/p1793370325995259"), "slack");
  assert.equal(slotOf("https://linear.app/acme/document/notes-3f2a9c1d8e7b"), null);
  assert.equal(slotOf('https://github.com/a"b/api/pull/7'), null, "no quote reaches a query");
});

const PR = (n, branch, more = {}) => ({
  url: `https://github.com/acme/api/pull/${n}`,
  branch,
  repo: "api",
  title: "",
  merged: false,
  ...more,
});

test("detectLinks: the branch's PR, else one it made, else its first prompt's", () => {
  const prs = [PR(1, "abc-7-fix"), PR(2, "other")];
  const start = ["https://github.com/acme/api/pull/9"];
  assert.equal(detectLinks({ start, branch: "abc-7-fix", repo: "api", prs }).pr, prs[0].url);
  assert.equal(detectLinks({ start, branch: "main", prs, made: [prs[1].url] }).pr, prs[1].url);
  assert.equal(detectLinks({ start, branch: "main", prs }).pr, start[0]);
  assert.equal(detectLinks({ branch: "main", prs }).pr, null);
});

test("detectLinks: the ticket its first prompt links, else the branch's, a named one, its PR's", () => {
  const url = "https://linear.app/acme/issue/ABC-1";
  assert.equal(detectLinks({ start: ["ABC-3", url], branch: "abc-2-x" }).ticket, url);
  assert.equal(detectLinks({ start: ["ABC-3"], branch: "abc-2-x" }).ticket, "ABC-2");
  assert.equal(detectLinks({ start: ["ABC-3"], branch: "main" }).ticket, "ABC-3");
  assert.equal(detectLinks({ branch: "main", asked: "ABC-4" }).ticket, "ABC-4");
  const prs = [PR(1, "fix", { title: "fix: ABC-5 retry" })];
  assert.equal(detectLinks({ branch: "fix", repo: "api", prs }).ticket, "ABC-5");
  assert.equal(detectLinks({}).ticket, null);
  assert.equal(detectLinks({ branch: "me/ABC-12" }).ticket, "ABC-12");
  assert.equal(detectLinks({ branch: "release-2024-10" }).ticket, null, "a date is no ticket");
  assert.equal(detectLinks({ branch: "fix-utf-8" }).ticket, null);
});

test('linksOf: a label wins, "none" unlinks, and only this agent\'s detected links count', () => {
  const slackUrl = "https://acme.slack.com/archives/C1/p1793370325995259";
  const detected = { t1: { created: 5, ticket: "ABC-1", pr: null, slack: slackUrl } };
  const agent = (labels = {}, created = 5) => ({ address: "t1", created_ms: created, labels });
  const links = linksOf(agent(), detected);
  assert.equal(links.ticket.url, "ABC-1");
  assert.equal(links.ticket.linked, false);
  assert.equal(links.pr, null);
  assert.equal(links.slack.link.kind, "slack");
  const own = linksOf(agent({ "link.ticket": "ABC-9", "link.slack": "none" }), detected);
  assert.equal(own.ticket.link.key, "ABC-9");
  assert.equal(own.ticket.linked, true);
  assert.equal(own.slack, null, "unlinked: nothing, though lasso found one");
  assert.equal(linksOf(agent({}, 9), detected).ticket, null, "an earlier agent's links");
  assert.equal(linksOf({ address: "t7" }, detected).pr, null, "no start time, nothing detected");
});

// A stand-in for hc that writes down its arguments.
const dir = mkdtempSync(join(tmpdir(), "lasso-"));
const fakeHc = join(dir, "hc"),
  calls = join(dir, "calls");
writeFileSync(fakeHc, `#!/bin/sh\necho "$@" >> "${calls}"\n`);
chmodSync(fakeHc, 0o755);
const link = (...args) =>
  execFileSync(new URL("../bin/herdr-link", import.meta.url).pathname, ["--agent", "t1", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    env: { ...process.env, LASSO_HC: fakeHc },
  }).trim();
const lastCall = () => readFileSync(calls, "utf8").trim().split("\n").at(-1);

test("herdr-link sets the slot's label, a reply's thread for Slack, and unlinks", () => {
  link("https://linear.app/acme/issue/ABC-1/some-title");
  assert.equal(lastCall(), "label t1 link.ticket=https://linear.app/acme/issue/ABC-1");
  link("https://github.com/acme/api/pull/7/files");
  assert.equal(lastCall(), "label t1 link.pr=https://github.com/acme/api/pull/7");
  link("https://acme.slack.com/archives/C1/p1793274899000001?thread_ts=1793274803.396029&cid=C1");
  assert.equal(
    lastCall(),
    "label t1 link.slack=https://acme.slack.com/archives/C1/p1793274803396029",
  );
  link("--unlink", "pr");
  assert.equal(lastCall(), "label t1 link.pr=none");
  assert.throws(() => link("https://example.com"));
  assert.throws(() => link("--unlink", "branch"));
});
