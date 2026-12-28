import { test } from "node:test";
import assert from "node:assert/strict";
import { prDetail, prItem, yourPrs, reviewPrs, ownerOf, fullPrs, isFull } from "./prs.js";

test("prDetail", () => {
  const thread = (isResolved, login) => ({
    isResolved,
    comments: {
      nodes:
        login === undefined
          ? []
          : [{ viewerDidAuthor: login === "me", author: login && { login } }],
    },
  });
  const node = {
    reviewThreads: {
      nodes: [
        thread(false, "reviewer"),
        thread(false, "reviewer"),
        thread(false, "bot"),
        thread(false, "me"), // answered: the agent replied as you
        thread(true, "reviewer"),
        thread(false, null), // a deleted account
        thread(false),
      ],
    },
    commits: {
      nodes: [
        {
          commit: {
            statusCheckRollup: {
              contexts: {
                nodes: [
                  { __typename: "CheckRun", name: "lint", conclusion: "FAILURE" },
                  { __typename: "CheckRun", name: "lint", conclusion: "FAILURE" },
                  { __typename: "CheckRun", name: "unit", conclusion: "SUCCESS" },
                  { __typename: "CheckRun", name: "e2e", conclusion: null },
                  { __typename: "StatusContext", context: "deploy", state: "ERROR" },
                ],
              },
            },
          },
        },
      ],
    },
  };
  assert.deepEqual(prDetail(node), {
    failing: ["lint", "deploy"],
    unresolved: 5,
    by: ["reviewer", "bot"],
  });
  // A PR with no checks and no reviews.
  const empty = { failing: [], unresolved: 0, by: [] };
  assert.deepEqual(prDetail({ commits: { nodes: [] } }), empty);
  assert.deepEqual(prDetail(null), empty);
});

test("the store's readers", () => {
  const summary = (number, more = {}) => ({
    number,
    title: `PR ${number}`,
    isDraft: false,
    state: "OPEN",
    reviewDecision: null,
    mergeable: "MERGEABLE",
    updatedAt: `2026-11-0${number}T10:00:00Z`,
    commits: { nodes: [{ commit: { statusCheckRollup: { state: "SUCCESS" } } }] },
    ...more,
  });
  const full = summary(3, {
    baseRefName: "main",
    mergeable: "CONFLICTING",
    commits: {
      nodes: [
        {
          commit: {
            statusCheckRollup: {
              state: "FAILURE",
              contexts: {
                nodes: [{ __typename: "CheckRun", name: "lint", conclusion: "FAILURE" }],
              },
            },
          },
        },
      ],
    },
  });
  const store = {
    byUrl: {
      "https://github.com/acme/api/pull/1": {
        branch: "one",
        repo: "api",
        mine: true,
        data: summary(1),
      },
      "https://github.com/Acme/api/pull/3": {
        branch: "three",
        repo: "api",
        mine: true,
        reviewing: true,
        data: full,
      },
      "https://github.com/acme/api/pull/4": {
        branch: "four",
        repo: "api",
        reviewing: true,
        data: null,
      },
      "https://github.com/acme/api/pull/5": { branch: "five", repo: "api", mine: true, data: null },
    },
  };
  assert.equal(isFull(summary(1)), false);
  assert.equal(isFull(full), true);
  // The newest change first; a PR not read yet is left out.
  assert.deepEqual(
    yourPrs(store).map((pr) => pr.number),
    [3, 1],
  );
  const [three, one] = yourPrs(store);
  assert.deepEqual(one, {
    number: 1,
    title: "PR 1",
    url: "https://github.com/acme/api/pull/1",
    branch: "one",
    repo: "api",
    draft: false,
    merged: false,
    closed: false,
    review: null,
    conflict: false,
    ci: "SUCCESS",
    updated: Date.parse("2026-11-01T10:00:00Z"),
  });
  // A PR read in full says which checks failed.
  assert.deepEqual(
    [three.ci, three.conflict, three.failing, three.unresolved],
    ["FAILURE", true, ["lint"], 0],
  );
  assert.deepEqual(
    reviewPrs(store).map((pr) => pr.branch),
    ["three", "four"],
  );
  assert.deepEqual(Object.keys(fullPrs(store)), ["https://github.com/acme/api/pull/3"]);
  assert.deepEqual(
    prItem("u", { branch: "b", repo: "r", data: summary(2, { state: "MERGED" }) }).merged,
    true,
  );
  assert.deepEqual(yourPrs(undefined), []);
});

test("ownerOf says who opened a PR, whatever the case of its URL", () => {
  const url = "https://github.com/acme/Api/pull/1";
  const store = (mine) => ({ byUrl: { [url]: { mine, reviewing: false, data: null } } });
  assert.equal(ownerOf(url.toLowerCase(), store(true)), "you");
  assert.equal(ownerOf(url, store(false)), "other");
  assert.equal(ownerOf(url, { byUrl: {} }), null);
  assert.equal(ownerOf(url, null), null);
});
