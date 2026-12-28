// The PRs lasso knows, as mods/lasso-data keeps them. Every mod reads PRs only from here:
//   task.pr  { at, byUrl: { [url]: { branch, repo, mine, reviewing, data } } }
// `mine`: you opened it. `reviewing`: you are asked to review it, or reviewed it. `data`: the
// PR as GitHub returns it. For a PR an agent works on, every field (lib/github.js fetchPrs);
// for your other PRs, the summary the poll reads; for one you only review, null.
// `at`: the last change.
import { shared } from "herdr";

const FAILED = new Set(["FAILURE", "ERROR", "TIMED_OUT", "STARTUP_FAILURE", "ACTION_REQUIRED"]);
const rollup = (data) => data?.commits?.nodes?.[0]?.commit?.statusCheckRollup;

// Only fetchPrs reads the base branch: the poll's summary has none.
export const isFull = (data) => Boolean(data?.baseRefName);

// The names of a PR's failed checks, and its open review threads that wait for an answer and
// who wrote them. A thread waits when its last comment is not yours: agents answer as you.
export function prDetail(data) {
  const failing = (rollup(data)?.contexts?.nodes ?? [])
    .filter((check) => FAILED.has(check.conclusion ?? check.state))
    .map((check) => check.name ?? check.context)
    .filter(Boolean);
  const open = (data?.reviewThreads?.nodes ?? [])
    .filter((thread) => !thread.isResolved)
    .map((thread) => thread.comments?.nodes?.[0])
    .filter((comment) => !comment?.viewerDidAuthor)
    .map((comment) => comment?.author?.login ?? null);
  return {
    failing: [...new Set(failing)],
    unresolved: open.length,
    by: [...new Set(open.filter(Boolean))],
  };
}

// One PR as the sidebar and the links read it.
export const prItem = (url, { branch, repo, data }) => ({
  number: data.number,
  title: data.title,
  url,
  branch,
  repo,
  draft: data.isDraft,
  merged: data.state === "MERGED",
  closed: data.state === "CLOSED",
  review: data.reviewDecision,
  // A base branch that moves on changes no other field of the PR.
  conflict: data.mergeable === "CONFLICTING",
  ci: rollup(data)?.state ?? null,
  updated: Date.parse(data.updatedAt),
  ...(isFull(data) ? prDetail(data) : {}),
});

const entries = (store) => Object.entries(store?.byUrl ?? {});

// Your open and merged PRs, the newest change first.
export const yourPrs = (store = shared("task.pr")) =>
  entries(store)
    .filter(([, entry]) => entry.mine && entry.data)
    .map(([url, entry]) => prItem(url, entry))
    .sort((a, b) => b.updated - a.updated);

// The open PRs you are asked to review or reviewed.
export const reviewPrs = (store = shared("task.pr")) =>
  entries(store)
    .filter(([, entry]) => entry.reviewing)
    .map(([url, { branch, repo }]) => ({ url, branch, repo }));

// Who opened a PR: "you", "other", or null while GitHub has not said.
export function ownerOf(url, store = shared("task.pr")) {
  const known = entries(store).find(([key]) => key.toLowerCase() === url.toLowerCase());
  return known ? (known[1].mine ? "you" : "other") : null;
}

// GitHub's full answer for each PR that has one, by lowercase URL.
export const fullPrs = (store = shared("task.pr")) =>
  Object.fromEntries(
    entries(store)
      .filter(([, entry]) => isFull(entry.data))
      .map(([url, entry]) => [url.toLowerCase(), entry.data]),
  );
