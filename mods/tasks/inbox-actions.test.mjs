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

test("nothing needs you: the page takes only Esc", () => {
  const view = { nav: {} };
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
});

test("while you type a reply, only Esc is the page's", () => {
  const pressed = [];
  const view = {
    replyTo: { key: "a" },
    nav: { row: thread("a", "needs"), actions: [{ run: () => pressed.push(1) }] },
  };
  assert.equal(press(view, "1"), false);
  assert.equal(press(view, "d"), false);
  assert.deepEqual(pressed, []);
  assert.equal(press(view, "escape"), true);
  assert.equal(view.replyTo, null);
});

test("a peek closes on P or Esc, and Esc then stays in the view", () => {
  const view = { nav: { row: thread("a", "needs"), actions: [], step() {} } };
  press(view, "p");
  assert.equal(view.peeking, "a");
  // Esc closes the peek and nothing else: you are still on the page.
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

test("one at a time: the first answer is picked, arrows move, Enter sends the picked one", () => {
  const sent = [];
  const view = {};
  // Each draw tells the keys what is on screen; this stands in for it. `age`: how long the
  // card has shown.
  const draw = (age = 1000) => {
    view.nav = {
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
  const bare = { nav: { row: thread("b", "needs"), actions: [], step() {}, pick: -1 } };
  assert.equal(press(bare, "down"), false);
  assert.equal(press(bare, "enter"), false);
});

test("a dialog: nothing is picked, Enter does nothing until an arrow picks", () => {
  const sent = [];
  const view = {};
  // As inbox.js draws a dialog card: no pick until the arrows move.
  const draw = () => {
    view.nav = {
      row: thread("a", "needs"),
      actions: [
        { dialog: true, run: () => sent.push(1) },
        { dialog: true, run: () => sent.push(2) },
      ],
      step() {},
      pick: view.pick?.key === "a" ? view.pick.at : -1,
      shownAt: 0,
    };
  };
  draw();
  assert.equal(press(view, "enter"), false);
  assert.deepEqual(sent, []);
  press(view, "down"); // picks the first option
  draw();
  assert.equal(view.nav.pick, 0);
  press(view, "enter");
  assert.deepEqual(sent, [1]);
  // A number is explicit: it still answers at once.
  press(view, "2");
  assert.deepEqual(sent, [1, 2]);
});
