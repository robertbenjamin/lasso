import { test } from "node:test";
import assert from "node:assert/strict";
import { stepMotion } from "./view.js";

const step = (at) => ({ at, text: `p${at}` });
const view = () => ({ agent: { address: "t1" } });

test("a new latest prompt in place of the last one: it leaves where it was, the rest stay", () => {
  const v = view();
  stepMotion(v, [step(1), step(2), step(3)]);
  const next = stepMotion(v, [step(1), step(2), step(4)]);
  assert.deepEqual(
    v.leaving.map(({ step: s, i, last }) => [s.at, i, last]),
    [[3, 2, true]],
  );
  assert.equal(next(step(4)).kind, "enter");
  assert.equal(next(step(2)).kind, undefined, "a step that stays only moves");
  assert.equal(v.dimming, null, "the lit one left: nothing to dim");
});

test("a new prompt after the last: the old last dims, the oldest of the rest leaves", () => {
  const v = view();
  stepMotion(v, [step(1), step(2), step(3)]);
  stepMotion(v, [step(1), step(3), step(4)]);
  assert.deepEqual(
    v.leaving.map(({ step: s }) => s.at),
    [2],
  );
  assert.equal(v.dimming, 3);
});

test("another agent's steps: nothing moves", () => {
  const v = view();
  stepMotion(v, [step(1)]);
  v.agent = { address: "t2" };
  const next = stepMotion(v, [step(5)]);
  assert.equal(v.leaving, null);
  assert.equal(next(step(5)).kind, undefined);
});
