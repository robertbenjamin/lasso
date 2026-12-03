import { test } from "node:test";
import assert from "node:assert/strict";
import { prForBranch, repoSpace, worktreeRepo } from "./git.js";

test("repoSpace: the main checkout's space, else the repo's first worktree space", () => {
  const main = { id: "main", name: "api", folder: "/code/api" };
  const wt = (id, repo) => ({ id, name: repo, folder: `/u/.herdr/worktrees/${repo}/${id}` });
  const spaces = [wt("oslo", "web"), wt("rome", "api"), wt("lima", "api")];
  assert.equal(repoSpace([...spaces, main], "api", "x"), "main");
  assert.equal(repoSpace(spaces, "api", "x"), "rome");
  assert.equal(repoSpace(spaces, "db", "x"), "x");
});

test("prForBranch matches the repo when two repos share a branch name", () => {
  const prs = [
    { repo: "web", branch: "fix-login", merged: false },
    { repo: "api", branch: "fix-login", merged: true },
    { repo: "api", branch: "fix-login", merged: false },
  ];
  assert.equal(prForBranch(prs, "fix-login", "api"), prs[2]);
  assert.equal(prForBranch(prs, "fix-login", "web"), prs[0]);
  assert.equal(prForBranch(prs, "fix-login", null), prs[0]);
  assert.equal(prForBranch(prs, "main", "api"), null);
});

test("worktreeRepo", () => {
  assert.equal(worktreeRepo("/Users/me/.herdr/worktrees/api/fix-login/src"), "api");
  assert.equal(worktreeRepo("/Users/me/code/api"), null);
});
