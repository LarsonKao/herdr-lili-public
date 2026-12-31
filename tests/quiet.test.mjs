import { test } from "node:test";
import assert from "node:assert/strict";
import { Mind } from "./lili.mjs";
import { Quiet } from "../mod/logic/quiet.js";

const A = (address, status, since) => ({ address, pane: "p-" + address, space: "s", tab: address, status, since, context: null });
// What she says about these agents, or null while the box is closed.
function desk(on = false) {
  const mind = new Mind(), quiet = new Quiet(on);
  const look = (...agents) => mind.update({ now: 60000, usage: { fiveHour: null, week: null }, agents, closed: quiet.closed });
  return { quiet, look, hear: (...agents) => { const mood = look(...agents); return quiet.hears(mood) ? mood.key.split(":").slice(0, 2).join(":") : null; } };
}

test("she talks until told not to", () => {
  const { quiet, look, hear } = desk();
  assert.equal(hear(A("a", "working", 1)), "work");
  quiet.close(look(A("a", "working", 1)));
  assert.equal(hear(A("a", "working", 1)), null); assert.equal(hear(A("a", "idle", 2)), null);
  quiet.open();
  assert.equal(hear(A("a", "working", 1)), "work");
});
test("closing it for one agent does not silence the next", () => {
  const { quiet, look, hear } = desk();
  const a = A("a", "blocked", 1), b = A("b", "blocked", 2), done = A("c", "done", 3);
  quiet.close(look(a));
  assert.equal(hear(a), null);
  assert.equal(hear(a, b), "need:b"); assert.equal(hear(a, done), "done:c");
  quiet.close(look(a, b)); quiet.close(look(a, b, done));
  assert.equal(hear(a, b, done), null);
});
test("with all of it closed she still points at the most urgent", () => {
  const { quiet, look } = desk();
  const a = A("a", "blocked", 1), working = A("w", "working", 1);
  quiet.close(look(a, working));
  assert.deepEqual([look(a, working).scene, look(a, working).pane], ["need", "p-a"]);
});
test("a closed one speaks again when it comes back", () => {
  const { quiet, look, hear } = desk();
  quiet.close(look(A("a", "blocked", 1)));
  assert.equal(hear(A("a", "working", 2)), null);
  assert.equal(quiet.closed.size, 0);
  assert.equal(hear(A("a", "blocked", 1)), "need:a");
});
