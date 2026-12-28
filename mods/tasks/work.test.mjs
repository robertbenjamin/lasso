import { test } from "node:test";
import assert from "node:assert/strict";
import { autoKind, prOwners, unread, openSubs, ticketOf } from "./work.js";
import { chips } from "./rows.js";

test("a tab has no kind until its agent's first prompt is read", () => {
  const agent = { address: "t1", created_ms: 5 };
  assert.equal(unread(agent, {}), true);
  assert.equal(unread(agent, { t1: { created: 5, start: null } }), true);
  // An older agent's links at the same address are not this agent's.
  assert.equal(unread(agent, { t1: { created: 4, start: [] } }), true);
  assert.equal(unread(agent, { t1: { created: 5, start: [] } }), false);
  assert.equal(unread({ address: "box/t1", created_ms: 5 }, {}), false);

  assert.equal(autoKind({ waiting: true }).id, "auto");
  assert.equal(autoKind({ waiting: false }).id, "side");
  assert.equal(autoKind({ reviewing: true, shipping: true, waiting: true }).id, "review");
  assert.equal(autoKind({ shipping: true, waiting: true }).id, "ship");
  // A ticket next to a PR nobody has read yet: it may be a review.
  assert.equal(autoKind({ loading: true, shipping: true }).id, "auto");
});

test("a linked PR's owner decides, unless the first prompt asks to build a ticket", () => {
  const url = "https://github.com/acme/api/pull/1";
  const links = [{ pr: { url } }, { pr: null }];
  const store = { byUrl: { [url]: { mine: false } } };
  assert.deepEqual(prOwners(links, null, store), ["other"]);
  assert.deepEqual(prOwners(links, { ticket: null }, { byUrl: {} }), [null]);
  assert.deepEqual(prOwners(links, { ticket: "ABC-1" }, store), []);
});

test("a folded sub-agent hides its own sub-agents, at any depth, and keeps its siblings", () => {
  const sub = (address, parent) => ({ terminal: { address, parent }, lines: [] });
  const subs = [sub("b", "a"), sub("c", "b"), sub("d", "c"), sub("e", "a")];
  const shown = (folded) => openSubs(subs, new Set(folded)).map((s) => s.terminal.address);
  assert.deepEqual(shown([]), ["b", "c", "d", "e"]);
  assert.deepEqual(shown(["b"]), ["b", "e"]);
  assert.deepEqual(shown(["c"]), ["b", "c", "e"]);
  const kids = new Map(
    openSubs(subs, new Set()).map((s) => [
      s.terminal.address,
      s.kids.map((k) => k.terminal.address),
    ]),
  );
  assert.deepEqual(kids.get("b"), ["c", "d"]);
  assert.deepEqual(kids.get("e"), []);
});

test("an agent's ticket opens its link, else the one Linear gives, and an unknown ID is none", () => {
  const agent = { address: "t1", created_ms: 5 };
  const url = "https://linear.app/acme/issue/ABC-1";
  const found = (ticket) => ({ t1: { created: 5, ticket } });
  const issues = { "ABC-1": { data: { url, title: "Fix it" } }, "SHA-256": { data: null } };
  const known = { key: "ABC-1", url, title: "Fix it" };
  assert.deepEqual(ticketOf(agent, issues, found("ABC-1")), known);
  assert.deepEqual(ticketOf(agent, issues, found(url)), known);
  assert.deepEqual(ticketOf(agent, {}, found(url)), { ...known, title: undefined });
  assert.equal(ticketOf(agent, {}, found("ABC-1")).url, null);
  assert.equal(ticketOf(agent, issues, found("SHA-256")), null);
  assert.equal(ticketOf(agent, issues, {}), null);
  const unlinked = { ...agent, labels: { "link.ticket": "none" } };
  assert.equal(ticketOf(unlinked, issues, found("ABC-1")), null);
});

test("a row shows its ticket before its PR, a narrow sidebar only the PR, and a switch hides each", () => {
  const theme = new Proxy({}, { get: () => "#808080" });
  const ticket = { key: "ABC-1", url: null };
  const pr = { number: 7, url: "https://github.com/acme/api/pull/7", title: "Fix it" };
  const shown = (own, ownPr, options) =>
    chips(theme, own, ownPr, { linear: true, github: true, ...options })?.__node.kids.map(
      (chip) => chip.__node.kids[0],
    ) ?? null;
  assert.deepEqual(shown(ticket, pr, { width: 268 }), ["ABC-1", "#7"]);
  assert.deepEqual(shown(ticket, pr, { width: 200 }), ["#7"]);
  assert.deepEqual(shown(ticket, null, { width: 200 }), ["ABC-1"]);
  assert.deepEqual(shown(null, pr, { width: 268 }), ["#7"]);
  assert.equal(shown(null, null, { width: 268 }), null);
  // Turned off in Settings > Look. A hidden PR leaves its room to the ticket.
  assert.deepEqual(shown(ticket, pr, { width: 268, linear: false }), ["#7"]);
  assert.deepEqual(shown(ticket, pr, { width: 200, github: false }), ["ABC-1"]);
  assert.equal(shown(ticket, pr, { width: 268, linear: false, github: false }), null);
});

test("a PR chip shows its status as symbols after the number, and failed checks as one more", () => {
  const theme = new Proxy({}, { get: () => "#808080" });
  const symbols = (pr) => {
    const [chip] = chips(
      theme,
      null,
      { number: 7, url: "u", title: "Fix it", ...pr },
      {
        github: true,
      },
    ).__node.kids;
    const [number, ...icons] = chip.__node.kids;
    assert.equal(number, "#7");
    return icons.map((icon) => /([^/]+)\.svg$/.exec(icon.__node.src)[1]);
  };
  assert.deepEqual(symbols({}), []);
  assert.deepEqual(symbols({ draft: true, review: "REVIEW_REQUIRED" }), ["circle-dashed"]);
  assert.deepEqual(symbols({ review: "REVIEW_REQUIRED", ci: "PENDING" }), ["clock"]);
  assert.deepEqual(symbols({ review: "CHANGES_REQUESTED" }), ["square-pen"]);
  assert.deepEqual(symbols({ review: "APPROVED", ci: "SUCCESS" }), ["check"]);
  assert.deepEqual(symbols({ review: "APPROVED", ci: "FAILURE" }), ["check", "x"]);
  assert.deepEqual(symbols({ ci: "ERROR" }), ["x"]);
  // Merged or closed, its review and checks no longer matter.
  assert.deepEqual(symbols({ merged: true, review: "APPROVED", ci: "FAILURE" }), ["git-merge"]);
  assert.deepEqual(symbols({ closed: true, draft: true, ci: "FAILURE" }), []);
});
