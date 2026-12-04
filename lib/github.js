// GitHub PRs with every field lasso reads: the Context panel's cards and next step, the
// Inbox's rules, and where a merged PR's release and deploy stand. mods/lasso-data reads them
// (task.pr, lib/prs.js).
import { exec } from "herdr";

const prFields = (
  number,
) => `number url title state isDraft reviewDecision mergeable updatedAt headRefName baseRefName repository { name }
  autoMergeRequest { enabledAt } mergedAt author { login }
  viewerDidAuthor viewerLatestReview { state }
  mergeCommit { checkSuites(first: 30) { nodes { status conclusion workflowRun { url event workflow { name } } } } }
  labels(first: 20) { nodes { name color } }
  reviewRequests(first: 10) { nodes { requestedReviewer { ... on User { login } ... on Team { name } } } }
  latestReviews(first: 10) { nodes { state url author { login } } }
  reviewThreads(first: 100) { nodes { isResolved comments(last: 1) { nodes { url viewerDidAuthor author { login } } } } }
  commits(last: 1) { nodes { commit { statusCheckRollup { state contexts(first: 100) { nodes { __typename
    ... on CheckRun { name status conclusion detailsUrl isRequired(pullRequestNumber: ${number}) }
    ... on StatusContext { context state targetUrl isRequired(pullRequestNumber: ${number}) } } } } } } }`;

// In the order of `links`, null when gh failed or the PR is unknown.
export async function fetchPrs(links) {
  // Safe to interpolate: parse (lib/links.js) allows only letters, digits, "_", "." and "-" in
  // owner and repo.
  const query = `{ ${links
    .map((link, i) => {
      const [, owner, repo] = /github\.com\/([^/]+)\/([^/]+)\/pull/.exec(link.url);
      return `p${i}: repository(owner: "${owner}", name: "${repo}") { pullRequest(number: ${link.number}) { ${prFields(link.number)} } }`;
    })
    .join(" ")} }`;
  const result = await exec("gh", ["api", "graphql", "-f", `query=${query}`]).catch(() => null);
  let data = {};
  try {
    data = JSON.parse(result?.stdout ?? "").data ?? {};
  } catch {}
  return links.map((_, i) => data[`p${i}`]?.pullRequest ?? null);
}

// The merge commit's push runs whose workflow name starts with "Release" or "Deploy".
const RUN_FAILED = new Set(["FAILURE", "TIMED_OUT", "STARTUP_FAILURE", "ACTION_REQUIRED"]);
export function deployState(pr) {
  const runs = (pr?.mergeCommit?.checkSuites?.nodes ?? []).filter(
    (suite) => suite.workflowRun?.event === "push",
  );
  const find = (name) =>
    runs.find((suite) =>
      suite.workflowRun.workflow?.name?.toLowerCase().startsWith(name.toLowerCase()),
    );
  const stateOf = (name) => {
    const suite = find(name);
    if (!suite) return null;
    if (suite.status !== "COMPLETED") return "running";
    if (suite.conclusion === "SUCCESS") return "done";
    return RUN_FAILED.has(suite.conclusion) ? "failed" : null;
  };
  return {
    release: stateOf("Release"),
    deploy: stateOf("Deploy"),
    urls: {
      release: find("Release")?.workflowRun.url ?? null,
      deploy: find("Deploy")?.workflowRun.url ?? null,
    },
  };
}

// Nothing more will change: deployed, failed, or no runs 30 minutes after the merge.
export function deployFinal(pr, now = Date.now()) {
  const { release, deploy } = deployState(pr);
  if (deploy === "done" || deploy === "failed" || release === "failed") return true;
  return !release && !deploy && now - Date.parse(pr?.mergedAt ?? 0) > 30 * 60000;
}
