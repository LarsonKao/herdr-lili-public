import { test } from "node:test";
import assert from "node:assert/strict";
import { allot, figureWidth } from "../mod/logic/height.js";

test("today's window: all of her, and a list that scrolls a little", () =>
  assert.deepEqual(allot(1103, 7 * 26 + 12 * 42, false), { mode: "full", list: 587, figure: 300 }));
test("a longer list scrolls instead of pushing her away", () =>
  assert.deepEqual(allot(1103, 3000, false), { mode: "full", list: 587, figure: 300 }));
test("a lower window takes from her once the list is down to about ten rows", () => {
  assert.deepEqual(allot(850, 700, false), { mode: "small", list: 420, figure: 214 });
  assert.deepEqual(allot(750, 700, false), { mode: "say", list: 534, figure: 0 });
  assert.deepEqual(allot(560, 700, false), { mode: "none", list: 416, figure: 0 });
  assert.equal(allot(750, 300, false).mode, "small", "a short list leaves her more");
  assert.equal(allot(60, 700, false).list, 0);
});
test("told to be quiet, she still stands there, but takes no room just to talk", () => {
  assert.equal(allot(1103, 700, true).mode, "full");
  assert.deepEqual(allot(750, 700, true), { mode: "none", list: 606, figure: 0 });
});
test("she fills the sidebar, but keeps her hands above the speech box", () => {
  assert.equal(figureWidth(270, 248), 258); assert.equal(figureWidth(200, 248), 210);
  assert.equal(figureWidth(270, 360), 284);
});
