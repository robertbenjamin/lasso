// herdr-slack-link saves the Slack link of an agent in slack-links.json, and lib/slack.js reads
// it back. Together they are how an agent's Slack link reaches the Context panel and the Inbox.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { slackLinkOf } from "../lib/slack.js";

const file = join(mkdtempSync(join(tmpdir(), "lasso-")), "slack-links.json");
const link = (...args) =>
  execFileSync(
    new URL("../bin/herdr-slack-link", import.meta.url).pathname,
    ["--agent", "t1", "--created", "5", ...args],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      env: { ...process.env, LASSO_SLACK_LINKS: file },
    },
  ).trim();
const saved = () => JSON.parse(readFileSync(file, "utf8")).t1;
const BASE = "https://acme.slack.com/archives/C1";
const THREAD = `${BASE}/p1793274803396029`;
const REPLY = `${BASE}/p1793274899000001`;

test("herdr-slack-link saves a reply's thread, a message in no thread as itself, and unlink", () => {
  assert.equal(link(THREAD), `Linked Slack thread: ${THREAD}`);
  assert.deepEqual(saved(), { created: 5, url: THREAD, message: false });
  assert.equal(
    link(`${REPLY}?thread_ts=1793274803.396029&cid=C1`),
    `Linked Slack thread: ${THREAD}`,
  );
  assert.equal(link(REPLY, "--parent", "1793274803.396029"), `Linked Slack thread: ${THREAD}`);
  assert.equal(link(REPLY, "--message"), `Linked Slack message: ${REPLY}`);
  assert.deepEqual(saved(), { created: 5, url: REPLY, message: true });
  assert.equal(link("--unlink"), "Unlinked Slack");
  assert.deepEqual(saved(), { created: 5, url: null, message: false });
  assert.throws(() => link("https://example.com"));
});

test("slackLinkOf takes only the link of the agent that runs at that address now", () => {
  const links = { t1: { created: 5, url: THREAD, message: false } };
  assert.equal(slackLinkOf(links, { address: "t1", created_ms: 5 }).url, THREAD);
  assert.equal(slackLinkOf(links, { address: "t1", created_ms: 9 }), null);
});
