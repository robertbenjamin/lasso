// bin/lasso-keep-session writes the command that brings an agent back to the agent's terminal.
// Runs the real script with stubs for hc and ps: the "terminal" is a file.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SCRIPT = new URL("../bin/lasso-keep-session", import.meta.url).pathname;
const home = mkdtempSync(join(tmpdir(), "lasso-keep-"));
const tty = join(home, "tty");
const stub = (name, body) =>
  writeFileSync(join(home, ".local/bin", name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
mkdirSync(join(home, ".local/bin"), { recursive: true });
stub("hc", `cat "$HOME/terminal.json"`);
stub("ps", `echo "..$HOME/tty"`);

const TASK = "Fix it: --model is wrong";
const LAUNCH = ["claude", "--permission-mode", "auto", "--resume", "old", "--model", "opus", TASK];
const KEPT = ["claude", "--permission-mode", "auto", "--model", "opus"];

function report(hook, env = {}) {
  rmSync(tty, { force: true });
  writeFileSync(
    join(home, "terminal.json"),
    JSON.stringify({ foreground: { pid: 42, argv: LAUNCH } }),
  );
  execFileSync(SCRIPT, {
    input: JSON.stringify({ session_id: "s1", ...hook }),
    env: {
      ...process.env,
      HOME: home,
      HC_TERMINAL_ID: "t1",
      CLAUDE_PID: "42",
      CLAUDE_PROJECT_DIR: "/work/a repo",
      OSC7577_TOKEN: "secret",
      ...env,
    },
  });
  if (!existsSync(tty)) return null;
  const sent = readFileSync(tty, "utf8");
  assert.ok(sent.startsWith("\x1b]7577;") && sent.endsWith("\x1b\\"));
  const [body, mac] = sent.slice("\x1b]7577;".length, -2).split(":mac=");
  assert.equal(mac, createHash("sha256").update(`${body}:secret`).digest("hex"));
  const fields = Object.fromEntries(body.split(":").map((pair) => pair.split(/=(.*)/s)));
  const text = (value) => Buffer.from(value, "base64").toString();
  assert.equal(fields.pid, "42");
  assert.equal(text(fields.cwd), "/work/a repo");
  return fields.argv.split(",").map(text);
}

test("an agent with a conversation comes back in it, with its options and without its task", () => {
  const resumed = [...KEPT, "--resume", "s1"];
  assert.deepEqual(report({ hook_event_name: "UserPromptSubmit" }), resumed);
  assert.deepEqual(report({ hook_event_name: "SessionStart", source: "resume" }), resumed);
  assert.deepEqual(report({ hook_event_name: "SessionStart", source: "compact" }), resumed);
});

test("a session with no prompt yet comes back empty: there is nothing to resume", () => {
  assert.deepEqual(report({ hook_event_name: "SessionStart", source: "startup" }), KEPT);
  assert.deepEqual(report({ hook_event_name: "SessionStart", source: "clear" }), KEPT);
});

test("only the terminal's own agent reports", () => {
  const hook = { hook_event_name: "UserPromptSubmit" };
  assert.equal(report({ ...hook, agent_id: "a1" }), null);
  assert.equal(report(hook, { CLAUDE_PID: "43" }), null);
  assert.equal(report(hook, { OSC7577_TOKEN: "" }), null);
});
