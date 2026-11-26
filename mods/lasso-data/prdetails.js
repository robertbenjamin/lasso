// Shared state this file writes:
//   task.prDetails  { [url]: { key, failing, unresolved, by, conflict } }
// What task.prs does not say about an open PR, for the Inbox's rules and briefs: the names of
// its failed checks, its open review threads that wait for an answer and who wrote them, and
// whether it has a merge conflict. Fetched only for the PRs asked for, and again only when a
// PR changed.

import { shared, setShared, exec } from "herdr";

const PR_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)$/;
const FIELDS = `mergeable
  reviewThreads(first: 100) { nodes { isResolved comments(last: 1) { nodes { author { login } } } } }
  commits(last: 1) { nodes { commit { statusCheckRollup { contexts(first: 100) { nodes { __typename
    ... on CheckRun { name conclusion } ... on StatusContext { context state } } } } } } }`;
const FAILED = new Set(["FAILURE", "ERROR", "TIMED_OUT", "STARTUP_FAILURE", "ACTION_REQUIRED"]);

// One PR's node as a detail. A thread waits for an answer when its last comment is not yours:
// agents answer as you.
export function prDetail(node, viewer) {
  const checks = node?.commits?.nodes?.[0]?.commit?.statusCheckRollup?.contexts?.nodes ?? [];
  const failing = checks
    .filter((check) => FAILED.has(check.conclusion ?? check.state))
    .map((check) => check.name ?? check.context)
    .filter(Boolean);
  const open = (node?.reviewThreads?.nodes ?? [])
    .filter((thread) => !thread.isResolved)
    .map((thread) => thread.comments?.nodes?.[0]?.author?.login ?? null)
    .filter((login) => login !== viewer);
  return {
    failing: [...new Set(failing)],
    unresolved: open.length,
    by: [...new Set(open.filter(Boolean))],
    conflict: node?.mergeable === "CONFLICTING",
  };
}

// A PR changed when GitHub says so, or when its checks moved.
const keyOf = (pr) => `${pr.updated}:${pr.ci}`;

export async function refreshPrDetails(prs) {
  const old = shared("task.prDetails") ?? {};
  const open = prs.filter((pr) => !pr.merged && PR_URL.test(pr.url));
  const kept = Object.fromEntries(
    open.filter((pr) => old[pr.url]).map((pr) => [pr.url, old[pr.url]]),
  );
  const due = open.filter((pr) => old[pr.url]?.key !== keyOf(pr));
  if (due.length) {
    // Safe to interpolate: PR_URL allows only letters, digits, "_", "." and "-".
    const query = `{ viewer { login } ${due
      .map((pr, i) => {
        const [, owner, repo, number] = PR_URL.exec(pr.url);
        return `p${i}: repository(owner: "${owner}", name: "${repo}") { pullRequest(number: ${number}) { ${FIELDS} } }`;
      })
      .join(" ")} }`;
    const result = await exec("gh", ["api", "graphql", "-f", `query=${query}`]).catch(() => null);
    let data = null;
    try {
      data = JSON.parse(result?.stdout ?? "").data;
    } catch {}
    // A PR gh could not read keeps its old detail, and is asked for again next time.
    due.forEach((pr, i) => {
      const node = data?.[`p${i}`]?.pullRequest;
      if (node) kept[pr.url] = { key: keyOf(pr), ...prDetail(node, data.viewer?.login) };
    });
  }
  if (JSON.stringify(kept) !== JSON.stringify(old)) setShared("task.prDetails", kept);
  return kept;
}
