import { test } from "node:test";
import assert from "node:assert/strict";
import { prDetail } from "./prdetails.js";

test("prDetail", () => {
  const thread = (isResolved, login) => ({
    isResolved,
    comments: { nodes: login === undefined ? [] : [{ author: login && { login } }] },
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
  assert.deepEqual(prDetail(node, "me"), {
    failing: ["lint", "deploy"],
    unresolved: 5,
    by: ["reviewer", "bot"],
  });
  // A PR with no checks and no reviews.
  const empty = { failing: [], unresolved: 0, by: [] };
  assert.deepEqual(prDetail({ commits: { nodes: [] } }, "me"), empty);
  assert.deepEqual(prDetail(null, "me"), empty);
});
