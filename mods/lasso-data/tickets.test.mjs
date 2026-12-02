import { test } from "node:test";
import assert from "node:assert/strict";
import { ticketLine } from "./tickets.js";

test("ticketLine", () => {
  const blocker = (identifier, type, name) => ({
    type: "blocks",
    issue: { identifier, state: { type, name } },
  });
  const issue = {
    identifier: "ABC-12",
    title: "Remove the flag",
    state: { name: "In Progress", type: "started" },
    inverseRelations: {
      nodes: [
        blocker("ABC-10", "started", "In Review"),
        blocker("ABC-11", "completed", "Done"),
        blocker("ABC-13", "canceled", "Canceled"),
        {
          type: "related",
          issue: { identifier: "ABC-14", state: { type: "started", name: "Todo" } },
        },
        { type: "blocks", issue: null },
      ],
    },
  };
  assert.deepEqual(ticketLine(issue), {
    id: "ABC-12",
    title: "Remove the flag",
    state: "In Progress",
    blockedBy: ["ABC-10 (In Review)"],
  });
  assert.deepEqual(ticketLine({ identifier: "ABC-1" }), {
    id: "ABC-1",
    title: "",
    state: "",
    blockedBy: [],
  });
});
