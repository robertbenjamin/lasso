import { exec, hc, notify, shared } from "herdr";
import { startLinks, branchState, branchName } from "./links.js";
import { bin, SLACK_URL, linkAsk, UNLINK_ASK } from "./lib/shared.js";

const USER_MESSAGE = '"message":{"role":"user","content":"';

// The first plain user message is the task. Null until the transcript has one.
export async function readStart(path) {
  const result = await exec("grep", ["-m", "20", "-F", USER_MESSAGE, path]);
  for (const line of result.stdout.split("\n")) {
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (entry.isMeta || typeof entry.message?.content !== "string") continue;
    return startLinks(entry.message.content);
  }
  return null;
}

// One sentence from Haiku, or null.
export async function summarize(thread) {
  const result = await exec(bin("lasso-slack-summary"), [thread.slice(0, 8000)]).catch(() => null);
  return (result?.code === 0 && result.stdout.trim().replace(/\.$/, "")) || null;
}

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
  // Safe to interpolate: URL_RE allows only letters, digits, "_", "." and "-" in owner and repo.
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

// Link Slack: the agent connects the Slack link you copied. It finds the thread and runs
// herdr-slack-link, which the panel then reads, so the panel needs no Slack read of its own.
export async function askToLink(address) {
  const copied = (await exec("pbpaste", []).catch(() => null))?.stdout ?? "";
  const url = SLACK_URL.exec(copied)?.[0];
  if (!url)
    return notify({ title: "Copy a Slack link first", body: "Then press Link Slack again." });
  const sent = await hc(["send", address, linkAsk(url)]).catch(() => null);
  if (sent?.code !== 0)
    notify({
      title: "The Slack link was not sent",
      body: sent?.stderr?.trim() || `to ${address}`,
      level: "error",
    });
}

export async function askToUnlink(address) {
  const sent = await hc(["send", address, UNLINK_ASK]).catch(() => null);
  if (sent?.code !== 0)
    notify({
      title: "Unlink was not sent",
      body: sent?.stderr?.trim() || `to ${address}`,
      level: "error",
    });
}
