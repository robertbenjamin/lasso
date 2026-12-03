export const TICKET = /\b([a-z]{2,6}-\d+)\b/i;

const DEFAULT_BRANCHES = new Set(["master", "main", "develop"]);
export const isFeatureBranch = (branch) => Boolean(branch) && !DEFAULT_BRANCHES.has(branch);

// ~/.herdr/worktrees/<repo>/<folder>
export const WORKTREE = /\/\.herdr\/worktrees\/([^/]+)\/([^/]+)/;
export const worktreeRepo = (cwd) => cwd?.match(WORKTREE)?.[1] ?? null;
// A worktree's repo, else its space's name.
export const repoOf = (spaceName, cwd) => worktreeRepo(cwd) ?? spaceName;

// The space on a repo's main checkout: named after the repo, and not in a worktree (a
// worktree's space is named after its repo too). With that space closed, its first worktree
// space stands in, as in the Spaces list. Its id, else `fallback`.
export const repoSpace = (spaces, repo, fallback) =>
  (
    spaces.find((s) => s.name === repo && !WORKTREE.test(s.folder ?? "")) ??
    spaces.find((s) => worktreeRepo(s.folder) === repo)
  )?.id ?? fallback;

// Two repos can share a branch name, so match the repo too when we know it.
export function prsOnBranch(prs, branch, repo) {
  if (!isFeatureBranch(branch)) return [];
  const onBranch = prs.filter((pr) => pr.branch === branch);
  const inRepo = onBranch.filter((pr) => pr.repo === repo);
  return inRepo.length ? inRepo : onBranch;
}

export function prForBranch(prs, branch, repo) {
  const matches = prsOnBranch(prs, branch, repo);
  return matches.find((pr) => !pr.merged) ?? matches[0] ?? null;
}
