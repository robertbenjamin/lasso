// herdr-worktree-gc on branches that no worktree has any more. Runs the real scripts on a
// throwaway home, with stubs for hc, herdr-app and gh.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BIN = new URL("../bin/", import.meta.url).pathname;

test("deletes a lasso branch with no worktree only when nothing would be lost", () => {
  const home = mkdtempSync(join(tmpdir(), "lasso-gc-"));
  const work = join(home, "work");
  const repo = join(work, "repo");
  const env = { ...process.env, HOME: home, HERDR_WORK_ROOT: work };
  const sh = (cmd, cwd = repo) =>
    execFileSync("/bin/sh", ["-c", cmd], { cwd, env, encoding: "utf8" }).trim();
  const stub = (name, body) =>
    writeFileSync(join(home, ".local/bin", name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });
  const branches = () => sh("git branch --format='%(refname:short)'").split("\n");
  const gc = () => execFileSync(join(BIN, "herdr-worktree-gc"), { env, encoding: "utf8" });
  const commit = "git -c user.name=t -c user.email=t@t commit -q --allow-empty -m";

  mkdirSync(join(home, ".local/bin"), { recursive: true });
  mkdirSync(work);
  stub("hc", `echo '{"terminals":[]}'`);
  stub("herdr-app", `echo '{"spaces":[],"recent":[]}'`);
  stub("gh", `cat "$HOME/pr-commits" 2>/dev/null`);
  sh("git init -q --bare origin.git && git clone -q origin.git repo 2>/dev/null", work);
  sh(`${commit} first && git push -q origin HEAD && git remote set-head origin -a`);

  // The agent switched to its own branch: "city" has nothing of its own.
  const city = sh(`${join(BIN, "herdr-worktree")} repo city`);
  sh(`git checkout -q -b ticket && ${commit} work`, city);
  // The worktree was removed by hand: "gone" has a commit that is nowhere else.
  const gone = sh(`${join(BIN, "herdr-worktree")} repo gone`);
  const sha = sh(`${commit} work && git rev-parse HEAD`, gone);
  sh(`git worktree remove ${gone}`);

  gc();
  assert.ok(!branches().includes("city"));
  assert.ok(branches().includes("gone"));
  assert.ok(branches().includes("ticket"));

  // Its PR is merged with later commits: the branch's last commit is in it.
  writeFileSync(join(home, "pr-commits"), `${sha}\n${"0".repeat(40)}\n`);
  gc();
  assert.ok(!branches().includes("gone"));
  assert.ok(branches().includes("ticket"));
});
