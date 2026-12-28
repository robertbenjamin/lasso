// herdr-worktree-gc on worktrees that no terminal is in, and on branches that no worktree has any
// more. Runs the real scripts on a throwaway home, with stubs for hc, herdr-app and gh.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BIN = new URL("../bin/", import.meta.url).pathname;

function setup() {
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
  // What GitHub answers: the number of open PRs ("" when it does not), and the merged PRs' commits.
  const github = (open, merged = "") =>
    stub("gh", `case "$*" in *"--state open"*) echo "${open}" ;; *) echo "${merged}" ;; esac`);
  const commit = "git -c user.name=t -c user.email=t@t commit -q --allow-empty -m";

  mkdirSync(join(home, ".local/bin"), { recursive: true });
  mkdirSync(work);
  stub("hc", `echo '{"terminals":[]}'`);
  stub("herdr-app", `echo '{"spaces":[],"recent":[]}'`);
  github(0);
  sh("git init -q --bare origin.git && git clone -q origin.git repo 2>/dev/null", work);
  sh(`${commit} first && git push -q origin HEAD && git remote set-head origin -a`);
  return { sh, branches, gc, github, commit };
}

test("deletes a lasso branch with no worktree only when nothing would be lost", () => {
  const { sh, branches, gc, github, commit } = setup();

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
  github(0, `${sha}\n${"0".repeat(40)}`);
  gc();
  assert.ok(!branches().includes("gone"));
  assert.ok(branches().includes("ticket"));
});

test("keeps a closed agent's worktree and branch while its PR is open or has unpushed commits", () => {
  const { sh, branches, gc, github, commit } = setup();
  const old = "touch -t 202001010000";
  const make = (name) => {
    const dir = sh(`${join(BIN, "herdr-worktree")} repo ${name}`);
    sh(`${commit} ${name}`, dir);
    return dir;
  };
  const age = (dir) =>
    sh(`${old} .git && ${old} "$(git rev-parse --path-format=absolute --git-dir)/logs/HEAD"`, dir);
  const pushed = make("pushed");
  sh("git push -q origin pushed", pushed);
  const unpushed = make("unpushed");
  const orphan = make("orphan");
  sh("git push -q origin orphan", orphan);
  sh(`git worktree remove ${orphan}`);
  [pushed, unpushed].forEach(age);

  for (const open of [1, ""]) {
    github(open);
    gc();
    assert.ok(existsSync(pushed));
    assert.ok(branches().includes("pushed"));
    assert.ok(branches().includes("orphan"));
  }

  github(0);
  gc();
  assert.ok(!existsSync(pushed));
  assert.ok(!branches().includes("pushed"));
  assert.ok(!branches().includes("orphan"));
  assert.ok(existsSync(unpushed));
  assert.ok(branches().includes("unpushed"));
});
