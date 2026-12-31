import { test } from "node:test";
import assert from "node:assert/strict";
import { Clock, blink, frameAt, swing } from "../mod/logic/motion.js";

test("swings there and back", () => {
  assert.equal(swing(0, 3, 14, 1000), 3); assert.equal(swing(500, 3, 14, 1000), 14); assert.equal(swing(1000, 3, 14, 1000), 3);
  assert.ok(Math.abs(swing(250, 0, 6, 1000) - 3) < 1e-9);
});
const front = { visible: true, active: true, moving: true };
test("the clock rests behind another window and stops out of sight", () => {
  const c = new Clock();
  assert.ok(c.tick(front)); assert.ok(c.tick(front));
  assert.equal(c.tick({ ...front, visible: false }), null);
  const rest = Array.from({ length: 8 }, () => c.tick({ ...front, active: false }));
  assert.equal(rest.filter(Boolean).length, 2);
});
test("the waiting mark still blinks when the clock rests", () => {
  const c = new Clock(), seen = [];
  for (let now = 0; now < 8000; now += 250) { const t = c.tick({ ...front, active: false }); if (t) seen.push(blink(now, t.beat)); }
  assert.deepEqual(new Set(seen).size, 2);
  for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i] - seen[i - 1]) >= 0.4);
  assert.ok(Math.min(...seen) >= 0.5);
});
test("marks are drawn once more after the last one stops", () => {
  const c = new Clock();
  assert.deepEqual([true, false, false, true].map((moving) => c.tick({ ...front, moving }).marks), [true, true, false, true]);
});
test("shows each picture for its time, over and over", () => {
  const seq = [[1, 3000], [2, 200], [1, 800]];
  assert.deepEqual([0, 2999, 3000, 3199, 3200, 4000, 7000].map((t) => frameAt(seq, t)), [1, 1, 2, 2, 1, 1, 2]);
});
