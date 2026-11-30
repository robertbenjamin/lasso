import { test } from "node:test";
import assert from "node:assert/strict";
import { threadsOf } from "./lib/shared.js";
import { threadTickets, ticketLine } from "./tickets.js";

const agent = (address, parent, more = {}) => ({
  address,
  parent,
  created_ms: 1,
  turn: 1,
  status: "idle",
  ...more,
});

test("threadTickets", () => {
  const members = threadsOf([agent("root"), agent("kid", "root"), agent("other", "root")])[0];
  const paneOf = new Map([
    ["root", { tab: "tab1", branch: "main" }],
    ["kid", { tab: "tab2", branch: "abc-12-fix-the-login" }],
    ["other", { tab: "tab3", branch: "me/ABC-12" }],
  ]);
  const titles = { tab1: { ticket: "ABC-7" }, other: { ticket: null } };
  const prs = [{ title: "fix: ABC-9 Remove the flag" }, { title: "feat: utf-8 names" }, {}];
  // The same ticket on two branches counts once; a word like "utf-8" is no ticket.
  assert.deepEqual(threadTickets(members, paneOf, prs, titles), ["ABC-7", "ABC-12", "ABC-9"]);
  assert.deepEqual(threadTickets(members, new Map(), []), []);
  // A branch that only holds a version or a date is no ticket.
  const loose = new Map([["root", { branch: "release-2024-10" }]]);
  assert.deepEqual(threadTickets(members.slice(0, 1), loose, []), []);
});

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
