import test from "node:test";
import assert from "node:assert/strict";
import { fades } from "./fade-text.js";

test("a text fades only when it is wider than its box", () => {
  const view = {
    fit: new Map([
      ["fits", { text: 80, box: 120 }],
      ["long", { text: 140, box: 120 }],
    ]),
  };
  assert.equal(fades(view, "fits"), false);
  assert.equal(fades(view, "long"), true);
  assert.equal(fades(view, "unmeasured"), false);
  assert.equal(fades({}, "long"), false);
});
