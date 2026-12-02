// bin/lasso-ask runs every background Claude call of lasso: these check the flags it passes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// A stand-in for claude that prints each argument on its own line, "<>" for an empty one.
const fake = join(mkdtempSync(join(tmpdir(), "lasso-")), "claude");
writeFileSync(fake, '#!/bin/sh\nfor a in "$@"; do echo "${a:-<>}"; done\n');
chmodSync(fake, 0o755);
const ask = (...args) =>
  execFileSync(new URL("../bin/lasso-ask", import.meta.url).pathname, args, {
    encoding: "utf8",
    env: { ...process.env, LASSO_ASK_CLAUDE: fake },
  }).split("\n");
const after = (args, flag) => args[args.indexOf(flag) + 1];

test("a bare call has no tools, no settings, no MCP and no saved session", () => {
  const args = ask("--effort", "high", "the prompt", "the input");
  assert.equal(after(args, "--model"), "haiku");
  assert.equal(after(args, "--effort"), "high");
  assert.equal(after(args, "--setting-sources"), "<>", "an empty value stays an argument");
  assert.equal(after(args, "--tools"), "<>");
  assert.ok(args.includes("--strict-mcp-config") && args.includes("--no-session-persistence"));
  assert.equal(after(args, "--system-prompt"), "the prompt");
  assert.ok(args.includes("the input"));
});

test("a call with tools allows only them, and denies the connectors' writes", () => {
  const tool = "mcp__claude_ai_Slack__slack_read_channel";
  const args = ask("--tools", tool, "Name it.", "C1");
  assert.equal(after(args, "--allowedTools"), `${tool},ToolSearch`);
  assert.equal(after(args, "--setting-sources"), "user");
  assert.match(after(args, "--disallowedTools"), /slack_send_message/);
  assert.match(after(args, "--settings"), /disableAllHooks/);
  assert.match(
    after(args, "--system-prompt"),
    /select:mcp__claude_ai_Slack__slack_read_channel\b.*Name it\./,
  );
  assert.throws(() => ask("only one"));
});
