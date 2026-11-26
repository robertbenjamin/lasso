import { test } from "node:test";
import assert from "node:assert/strict";
import { prDetail } from "./prdetails.js";

test("prDetail", () => {
  const thread = (isResolved, login) => ({
    isResolved,
    comments: { nodes: login === undefined ? [] : [{ author: login && { login } }] },
  });
  const node = {
    mergeable: "CONFLICTING",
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
  assert.deepEqual(prDetail(node, "me"), {
    failing: ["lint", "deploy"],
    unresolved: 5,
    by: ["reviewer", "bot"],
    conflict: true,
  });
  // A PR with no checks, no reviews and no answer from GitHub about merging yet.
  const empty = { failing: [], unresolved: 0, by: [], conflict: false };
  assert.deepEqual(prDetail({ mergeable: "UNKNOWN", commits: { nodes: [] } }, "me"), empty);
  assert.deepEqual(prDetail(null, "me"), empty);
});
