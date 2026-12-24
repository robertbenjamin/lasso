import { test } from "node:test";
import assert from "node:assert/strict";
import { zoomStep } from "./zoom.js";

test("zoomStep", () => {
  assert.deepEqual(zoomStep(undefined, true, 1.1), { keep: 1.1 }); // a new screen
  assert.deepEqual(zoomStep(1.4, true, 1.1), { set: 1.4 }); // back on a known screen
  assert.deepEqual(zoomStep(1.4, false, 1.5), { keep: 1.5 }); // zoomed on this screen
  assert.deepEqual(zoomStep(1.4, true, 1.4), {});
});
