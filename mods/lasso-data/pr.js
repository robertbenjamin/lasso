// Shared state this file writes:
//   task.pr      every PR lasso knows (lib/prs.js)
//   task.prPoll  { at, error }  when the poll last ran and what went wrong (the Inbox's bar)
//
// Two things read GitHub. pollPrs finds which PRs exist: yours with a summary, and the ones
// you review. refreshPr reads PRs in full: the ones the live agents work on.

import { terminals, shared, setShared, exec } from "herdr";
import { fetchPrs, deployFinal, linksOf, focusedTerminal, isFull, parse } from "./lib/shared.js";
import { hears, MAX_HEARD } from "./prevents.js";

const MINUTE = 60000;
const SUMMARY = `number title url headRefName isDraft reviewDecision mergeable updatedAt state repository { name }
  commits(last: 1) { nodes { commit { statusCheckRollup { state } } } }`;
const POLL = `query { viewer { pullRequests(states: [OPEN, MERGED], first: 50, orderBy: {field: UPDATED_AT, direction: DESC}) { nodes { ${SUMMARY} } } }
  requested: search(query: "is:pr is:open review-requested:@me", type: ISSUE, first: 100) { ...head }
  reviewed: search(query: "is:pr is:open reviewed-by:@me -author:@me", type: ISSUE, first: 100) { ...head } }
fragment head on SearchResultItemConnection { nodes { ... on PullRequest { url headRefName repository { name } } } }`;

const read = new Map(); // lowercase URL → when it was last read in full

const lower = (url) => url.toLowerCase();
const checks = (data) => data?.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state;

// The store's spelling of a URL: a link you pasted may differ from GitHub's in case.
const keyIn = (byUrl, url) => Object.keys(byUrl).find((key) => lower(key) === lower(url)) ?? url;

// Applied to the store as it is now, not as it was before a gh call: two reads can overlap.
function save(change) {
  const old = shared("task.pr")?.byUrl ?? {};
  const byUrl = change(old);
  if (JSON.stringify(byUrl) !== JSON.stringify(old))
    setShared("task.pr", { at: Date.now(), byUrl });
}

// The live agents' PRs, each once.
export function linkedPrs() {
  const links = terminals()
    .filter((agent) => agent.state === "live" && agent.program?.agent)
    .map((agent) => linksOf(agent).pr?.link)
    .filter(Boolean);
  return [...new Map(links.map((link) => [link.url, link])).values()];
}

// What the poll sees change. A full read that differs here is stale.
const signature = (data) =>
  [
    data.updatedAt,
    data.state,
    data.isDraft,
    data.reviewDecision,
    data.mergeable,
    checks(data),
  ].join("|");

// Returns the PRs read in full that changed since: read them again.
export async function pollPrs() {
  let data;
  try {
    const result = await exec("gh", ["api", "graphql", "-f", `query=${POLL}`]);
    if (result.code !== 0)
      throw new Error(result.stderr.trim().split("\n")[0] || `gh exited with ${result.code}`);
    data = JSON.parse(result.stdout).data;
  } catch (e) {
    setShared("task.prPoll", { ...shared("task.prPoll"), error: String(e?.message ?? e) });
    return [];
  }
  const linked = new Set(linkedPrs().map((link) => lower(link.url)));
  const stale = [];
  save((old) => {
    const before = new Map(Object.entries(old).map(([url, entry]) => [lower(url), entry]));
    // Only a PR an agent works on keeps its full read: nothing else reads it again.
    const fullOf = (url) => {
      const was = linked.has(lower(url)) ? before.get(lower(url))?.data : null;
      return isFull(was) ? was : null;
    };
    const next = {};
    for (const node of data.viewer.pullRequests.nodes) {
      const full = fullOf(node.url);
      if (full && signature(full) !== signature(node)) stale.push(node.url);
      next[node.url] = {
        branch: node.headRefName,
        repo: node.repository.name,
        mine: true,
        reviewing: false,
        data: full ?? node,
      };
    }
    for (const node of [...data.requested.nodes, ...data.reviewed.nodes])
      next[node.url] = {
        branch: node.headRefName,
        repo: node.repository.name,
        mine: false,
        data: fullOf(node.url),
        ...next[node.url],
        reviewing: true,
      };
    // A PR an agent works on stays, also when it is not in your lists.
    const found = new Set(Object.keys(next).map(lower));
    for (const [url, entry] of Object.entries(old))
      if (linked.has(lower(url)) && !found.has(lower(url))) next[url] = entry;
    return next;
  });
  setShared("task.prPoll", { at: Date.now(), error: null });
  return stale;
}

// Reads these PRs in full, ten per gh call. A failed read keeps what was read before.
export async function refreshPr(urls, now = Date.now()) {
  const links = [...new Set(urls)].map(parse).filter((link) => link?.kind === "pr");
  for (let start = 0; start < links.length; start += 10) {
    const batch = links.slice(start, start + 10);
    const got = await fetchPrs(batch);
    for (const link of batch) read.set(lower(link.url), now);
    save((old) => {
      const next = { ...old };
      for (const data of got.filter(Boolean)) {
        const url = keyIn(old, data.url);
        next[url] = {
          branch: data.headRefName,
          repo: data.repository.name,
          mine: data.viewerDidAuthor,
          reviewing: false,
          ...old[url],
          data,
        };
      }
      return next;
    });
  }
}

// When a PR an agent works on is read again. A merged one until its deploy settles; a closed
// one, never. An open one GitHub tells us about (prevents.js) only as a safety net. Else on
// a timer: running checks, sooner; one of yours later, as the poll says when it changed.
function due(link, entry, now, focused) {
  const last = read.get(lower(link.url));
  if (!last) return true;
  const age = now - last,
    data = entry?.data;
  if (!isFull(data)) return age > MINUTE;
  if (data.state === "MERGED") return !deployFinal(data) && age > MINUTE;
  if (data.state === "CLOSED") return false;
  if (hears(link.url)) return age > 5 * MINUTE;
  const checksRun = ["PENDING", "EXPECTED"].includes(checks(data));
  if (focused) return age > (checksRun ? 30000 : MINUTE);
  return age > (checksRun ? MINUTE : entry.mine ? 5 * MINUTE : 2 * MINUTE);
}

export async function refreshDue(now = Date.now()) {
  const byUrl = shared("task.pr")?.byUrl ?? {};
  const focus = focusedTerminal(),
    focused = focus ? linksOf(focus).pr?.link.url : null;
  const todo = linkedPrs().filter((link) =>
    due(link, byUrl[keyIn(byUrl, link.url)], now, link.url === focused),
  );
  if (todo.length)
    await refreshPr(
      todo.map((link) => link.url),
      now,
    );
}

// The open PRs the agents work on: the ones worth a listener (prevents.js).
export function openLinked() {
  const byUrl = shared("task.pr")?.byUrl ?? {};
  const closed = (url) => ["MERGED", "CLOSED"].includes(byUrl[keyIn(byUrl, url)]?.data?.state);
  return linkedPrs()
    .map((link) => link.url)
    .filter((url) => !closed(url))
    .slice(0, MAX_HEARD);
}

// Before a brief reads these PRs: the ones not read in full yet.
export function readInFull(urls) {
  const byUrl = shared("task.pr")?.byUrl ?? {};
  return refreshPr(urls.filter((url) => !isFull(byUrl[keyIn(byUrl, url)]?.data)));
}
