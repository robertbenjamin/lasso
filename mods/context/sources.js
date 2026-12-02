import { exec, notify, shared } from "herdr";
import { branchState, branchName } from "./links.js";
import { bin } from "./lib/shared.js";

export async function readBranch(cwd) {
  const result = await exec(bin("lasso-branch-state"), [cwd]).catch(() => null);
  if (result?.code !== 0) return null;
  const out = result.stdout.trim();
  return { branch: branchName(out.split("\n")[0]), line: branchState(out) };
}

const prFields = (
  number,
) => `url title state isDraft reviewDecision mergeable baseRefName autoMergeRequest { enabledAt } mergedAt author { login }
  viewerDidAuthor viewerLatestReview { state }
  mergeCommit { checkSuites(first: 30) { nodes { status conclusion workflowRun { url event workflow { name } } } } }
  labels(first: 20) { nodes { name color } }
  reviewRequests(first: 10) { nodes { requestedReviewer { ... on User { login } ... on Team { name } } } }
  latestReviews(first: 10) { nodes { state url author { login } } }
  reviewThreads(first: 100) { nodes { isResolved comments(last: 1) { nodes { url author { login } } } } }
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

// Claude Code's full-screen mode scrolls its own chat. bin/lasso-reveal jumps to the step's
// chat row in one step, in a session that runs lasso's Claude Code mod. Otherwise
// bin/lasso-jump pages from the end nearer the prompt (`place`: 0 first, 1 latest) until the
// prompt's "❯" line shows.
// The timeout: a jump takes under a second, and step clicks wait for it.
// shortcut: without the mod, a prompt sent twice finds the one nearer that end.
export async function scrollToPrompt(address, step) {
  const run = (script, args) => exec(bin(script), args, { timeout: 2000 }).catch(() => null);
  const session = /([^/]+)\.jsonl$/.exec((shared("task.transcripts") ?? {})[address] ?? "")?.[1];
  if (step.uuid && session) {
    const jumped = await run("lasso-reveal", [address, session, step.uuid]);
    if (jumped?.code === 0) return;
  }
  await run("lasso-jump", [address, step.prompt, (step.place ?? 1) < 0.5 ? "top" : "end"]);
}

// Links `url` in the agent's `slot` (bin/herdr-link), or unlinks it when `url` is null. A
// failure says why in a note.
export async function setLink(address, slot, url) {
  const args = url ? [url] : ["--unlink", slot];
  const done = await exec(bin("herdr-link"), ["--agent", address, ...args]).catch(() => null);
  if (done?.code !== 0)
    notify({
      title: url ? "The link was not saved" : "The link was not removed",
      body: done?.stderr?.trim() || "herdr-link failed",
      level: "error",
    });
}
