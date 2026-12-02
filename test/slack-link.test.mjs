// herdr-slack-link prints the link it connects, and lib/slack.js finds the newest one in a
// transcript. Together they are how an agent's Slack link reaches the Context panel and the Inbox.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { linkedIn } from "../lib/slack.js";

const link = (...args) =>
  execFileSync(new URL("../bin/herdr-slack-link", import.meta.url).pathname, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
const BASE = "https://acme.slack.com/archives/C1";
const THREAD = `${BASE}/p1793274803396029`;
const REPLY = `${BASE}/p1793274899000001`;

test("herdr-slack-link links a reply's thread, and a message in no thread as itself", () => {
  assert.equal(link(THREAD), `Linked Slack thread: ${THREAD}`);
  assert.equal(
    link(`${REPLY}?thread_ts=1793274803.396029&cid=C1`),
    `Linked Slack thread: ${THREAD}`,
  );
  assert.equal(link(REPLY, "--parent", "1793274803.396029"), `Linked Slack thread: ${THREAD}`);
  assert.equal(link(REPLY, "--message"), `Linked Slack message: ${REPLY}`);
  assert.throws(() => link("https://example.com"));
  assert.equal(link("--unlink"), "Unlinked Slack");
});

test("linkedIn takes the newest herdr-slack-link output, not other output that shows it", () => {
  const call = (id, command) =>
    JSON.stringify({
      message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] },
    });
  const result = (id, content, more = {}) =>
    JSON.stringify({
      message: { content: [{ type: "tool_result", tool_use_id: id, content, ...more }] },
    });
  const lines = [
    call("a", `herdr-slack-link ${THREAD}`),
    result("a", `Linked Slack thread: ${THREAD}`),
    call("b", `herdr-slack-link ${REPLY} --message`),
    result("b", [{ type: "text", text: `Linked Slack message: ${REPLY}` }]),
    call("c", `herdr-slack-link ${BASE}/p2`),
    result("c", `Linked Slack thread: ${BASE}/p2`, { is_error: true }),
    // A parent reading its child's screen sees the child's line: not this agent's link.
    call("d", "hc read t7"),
    result("d", `Linked Slack thread: ${BASE}/p3`),
  ];
  assert.deepEqual(linkedIn(lines), { url: REPLY, message: true });
  assert.equal(linkedIn(lines.slice(6)), null);
  const unlinked = [
    ...lines,
    call("e", "herdr-slack-link --unlink"),
    result("e", "Unlinked Slack"),
  ];
  assert.deepEqual(linkedIn(unlinked), { url: null, message: false });
});
