import { test } from "node:test";
import assert from "node:assert/strict";
import { dropAt, landing } from "../mod/logic/move.js";

const SPACES = [{ id: "s1", machine: null, tabs: [{ id: "a" }, { id: "b" }, { id: "c" }] }, { id: "s2", machine: null, tabs: [{ id: "x" }] },
  { id: "far", machine: "pc", tabs: [] }];
const space = (id) => ({ kind: "space", id }), tab = (id, space = "s1", pinned = false) => ({ kind: "tab", tab: id, space, pinned });

test("a tab moves to the place of the tab it is dropped on", () => {
  assert.deepEqual(dropAt(SPACES, tab("a"), tab("c")), { command: "tab.move", args: { id: "a", index: 3 }, after: true });
  assert.deepEqual(dropAt(SPACES, tab("c"), tab("a")), { command: "tab.move", args: { id: "c", index: 1 }, after: false });
});
test("a space can be dropped on any row of another space", () => {
  assert.deepEqual(dropAt(SPACES, space("s1"), space("s2")), { command: "space.move", args: { id: "s1", index: 2 }, after: true });
  assert.deepEqual(dropAt(SPACES, space("s2"), tab("b")), { command: "space.move", args: { id: "s2", index: 1 }, after: false });
});
test("the landing line is at the edge of the whole space", () => {
  const rows = [space("s1"), tab("a"), tab("b"), space("s2"), tab("x", "s2"), tab("y", "s2")];
  assert.equal(landing(rows, rows[0], rows[4], true), rows[5]);
  assert.equal(landing(rows, rows[3], rows[2], false), rows[0]);
  assert.equal(landing(rows, rows[1], rows[2], true), rows[2]);
});
test("nowhere to go", () => {
  for (const [from, over] of [[tab("a"), tab("a")], [tab("a"), tab("x", "s2")], [tab("a"), space("s2")], [tab("a", "s1", true), tab("b")],
    [space("s1"), space("s1")], [space("s1"), tab("a")], [space("s1"), space("far")], [space("gone"), space("s1")], [null, tab("a")], [tab("a"), null]])
    assert.equal(dropAt(SPACES, from, over), null);
});
