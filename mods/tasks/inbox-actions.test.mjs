import { test } from "node:test";
import assert from "node:assert/strict";
import { keyDown } from "./inbox-actions.js";

// A key press as the page gets it. Returns whether the page took the key.
function press(view, key, modifiers = {}) {
  let taken = false;
  keyDown(view, { key, modifiers }, { stop_propagation: () => (taken = true), notify() {} });
  return taken;
}
const thread = (key, section = "quiet") => ({
  key,
  section,
  members: [{ agent: { address: key }, depth: 0, status: "idle" }],
  choices: [],
});

test("the overview's arrows walk the rows as shown", () => {
  const view = { nav: { one: false, order: [thread("a", "needs"), thread("b"), thread("c")] } };
  // Enter does nothing until a row is picked.
  assert.equal(press(view, "enter"), false);
  // The first arrow shows where you are: the top row, whichever arrow it is.
  assert.equal(press(view, "up"), true);
  assert.equal(view.sel, "a");
  press(view, "down");
  press(view, "down");
  press(view, "down"); // stops at the last row
  assert.equal(view.sel, "c");
  press(view, "up");
  assert.equal(view.sel, "b");
  // The picked row is gone (its thread closed): the next arrow starts at the top again.
  view.sel = "gone";
  press(view, "down");
  assert.equal(view.sel, "a");
  // Enter on a thread that needs you opens it in the one-at-a-time view.
  assert.equal(press(view, "enter"), true);
  assert.equal(view.oneKey, "a");
});

test("no rows, no keys: an empty page takes only what it can use", () => {
  const view = { nav: { one: false, order: [] } };
  assert.equal(press(view, "down"), false);
  assert.equal(press(view, "x"), false);
  assert.equal(press(view, "escape"), true);
  assert.equal(press({}, "down"), false); // before the first draw
});

test("one at a time: numbers press the buttons, arrows change the thread", () => {
  const pressed = [];
  const steps = [];
  const view = {
    nav: {
      one: true,
      row: { ...thread("a", "needs"), canDismiss: false },
      actions: [{ run: () => pressed.push(1) }, { run: () => pressed.push(2) }],
      step: (by) => steps.push(by),
    },
  };
  assert.equal(press(view, "2"), true);
  assert.equal(press(view, "3"), false); // no third button
  assert.deepEqual(pressed, [2]);
  press(view, "right");
  press(view, "left");
  assert.deepEqual(steps, [1, -1]);
  // Nothing to dismiss: the key is not taken.
  assert.equal(press(view, "d"), false);
  // ⌘, ctrl and alt keys are Herdr's.
  assert.equal(press(view, "1", { platform: true }), false);
  assert.deepEqual(pressed, [2]);
  // Nothing needs you: only the view keys work.
  const empty = { nav: { one: true } };
  assert.equal(press(empty, "1"), false);
  assert.equal(press(empty, "right"), false);
  assert.equal(press(empty, "tab"), true);
});

test("while you type a reply, only Esc is the page's", () => {
  const pressed = [];
  const view = {
    replyTo: { key: "a" },
    nav: { one: true, row: thread("a", "needs"), actions: [{ run: () => pressed.push(1) }] },
  };
  assert.equal(press(view, "1"), false);
  assert.equal(press(view, "d"), false);
  assert.deepEqual(pressed, []);
  assert.equal(press(view, "escape"), true);
  assert.equal(view.replyTo, null);
});

test("a peek closes on P or Esc, and Esc then stays in the view", () => {
  const view = { nav: { one: true, row: thread("a", "needs"), actions: [], step() {} } };
  press(view, "p");
  assert.equal(view.peeking, "a");
  // Esc closes the peek and nothing else: you are still in the one-at-a-time view.
  assert.equal(press(view, "escape"), true);
  assert.equal(view.peeking, null);
  press(view, "p");
  press(view, "p");
  assert.equal(view.peeking, null);
  // Moving to another thread closes the peek of the one you left.
  press(view, "p");
  press(view, "right");
  assert.equal(view.peeking, null);
});

test("Esc goes back the way you came", () => {
  const one = (more) => ({ nav: { one: true, row: thread("a", "needs"), actions: [] }, ...more });
  // A row of the overview opened this thread: Esc takes you back to the overview.
  const viaList = { nav: { one: false, order: [thread("a", "needs")] } };
  press(viaList, "down");
  press(viaList, "enter");
  assert.equal(viaList.fromList, true);
  // Both ways the page takes the key; where it goes is the view's `fromList`.
  assert.equal(press(one({ fromList: true }), "escape"), true);
  assert.equal(press(one({ fromList: false }), "escape"), true);
});

test("one at a time: the first answer is picked, arrows move, Enter sends the picked one", () => {
  const sent = [];
  const view = {};
  // Each draw tells the keys what is on screen; this stands in for it. `age`: how long the
  // card has shown.
  const draw = (age = 1000) => {
    view.nav = {
      one: true,
      row: thread("a", "needs"),
      actions: [{ run: () => sent.push(1) }, { run: () => sent.push(2) }],
      step() {},
      pick: view.pick?.key === "a" ? view.pick.at : 0,
      shownAt: Date.now() - age,
    };
  };
  // A card that just appeared ignores Enter: the press that opened it must not answer it.
  draw(50);
  assert.equal(press(view, "enter"), false);
  assert.deepEqual(sent, []);
  // After that, Enter sends the first answer, the one that shows as picked.
  draw();
  assert.equal(press(view, "enter"), true);
  assert.deepEqual(sent, [1]);
  press(view, "up"); // stays on the first answer
  draw();
  assert.equal(view.nav.pick, 0);
  press(view, "down");
  draw();
  press(view, "down"); // stops at the last answer
  draw();
  assert.equal(view.nav.pick, 1);
  press(view, "enter");
  assert.deepEqual(sent, [1, 2]);
  // A card with no answers takes neither key.
  const bare = { nav: { one: true, row: thread("b", "needs"), actions: [], step() {}, pick: -1 } };
  assert.equal(press(bare, "down"), false);
  assert.equal(press(bare, "enter"), false);
});
