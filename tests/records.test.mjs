import { test } from "node:test";
import assert from "node:assert/strict";
import { FIVE_HOURS, WEEK, contextOf, contextView, latestUsage, parseRecord, usageView } from "../mod/logic/records.js";

test("stale Claude record is ignored once the terminal runs Codex", () => {
  const rec = { v: 1, terminal: "t1", at: 1, context: 68 };
  assert.equal(contextOf({ app: "codex" }, rec), null);
  assert.equal(contextOf({ app: "claude-code" }, rec), 68);
  assert.equal(contextOf({ app: "claude-code" }, { ...rec, context: null }), null);
  assert.equal(contextOf({ app: "claude-code" }, null), null);
  assert.equal(contextOf(null, rec), null);
});
test("context is rounded", () => assert.equal(contextOf({ app: "claude-code" }, { context: 49.6 }), 50));
test("usage: 1h30m left of 5h is 70% elapsed", () => {
  const now = 1e12;
  assert.deepEqual(usageView({ used: 50, resetsAt: now + 90 * 60000 }, now, FIVE_HOURS), { used: 50, elapsed: 70, state: "ok" });
  assert.equal(usageView({ used: 90, resetsAt: now - 1 }, now, FIVE_HOURS).state, "reset");
  assert.equal(usageView(null, now, FIVE_HOURS).state, "none");
});
test("elapsed stays between 0 and 100", () => assert.equal(usageView({ used: 1, resetsAt: 2 * WEEK }, 0, WEEK).elapsed, 0));
test("latest usage skips newer records without numbers", () => {
  const a = { at: 10, fiveHour: { used: 40, resetsAt: 9, at: 10 }, week: null }, b = { at: 20, fiveHour: null, week: { used: 5, resetsAt: 9, at: 20 } };
  assert.deepEqual(latestUsage([a, b]), { fiveHour: a.fiveHour, week: b.week });
  assert.deepEqual(latestUsage([b, { at: 5, fiveHour: null, week: { used: 1, resetsAt: 9, at: 5 } }]), { fiveHour: null, week: b.week });
});
test("an idle agent repeating old numbers does not win", () => {
  const busy = { at: 20, fiveHour: { used: 72, resetsAt: 9, at: 20 }, week: null };
  const idle = { at: 30, fiveHour: { used: 9, resetsAt: 9, at: 3 }, week: null };
  const old = { at: 40, fiveHour: { used: 8, resetsAt: 9 }, week: null };
  assert.equal(latestUsage([busy, idle, old]).fiveHour.used, 72);
  assert.equal(latestUsage([old]).fiveHour.used, 8);
});
test("both limits are found in a map's values, which can be walked only once", () => {
  const records = new Map([["t1", { fiveHour: { used: 1, resetsAt: 9, at: 1 }, week: { used: 2, resetsAt: 9, at: 1 } }]]);
  assert.equal(latestUsage(records.values()).week?.used, 2);
});
test("right after installing, the fullest of the latest period wins", () => {
  const rec = (used, resetsAt) => ({ fiveHour: { used, resetsAt, at: 0 }, week: null });
  assert.equal(latestUsage([rec(9, 20), rec(72, 20), rec(95, 10), rec(66, 20)]).fiveHour.used, 72);
});
test("an empty conversation has no context to show", () => assert.equal(contextOf({ app: "claude-code" }, { context: 0 }), null));
test("broken text is null", () => { for (const t of [null, "", "{", "null", '{"v":2}']) assert.equal(parseRecord(t), null); });
test("a context meter's mark is at the limit, and full means at the limit or over", () => {
  assert.deepEqual(contextView(69, 70), { used: 69, tick: 70, over: false });
  assert.deepEqual(contextView(70, 70), { used: 70, tick: 70, over: true });
  assert.deepEqual(contextView(null, 50), { used: 0, tick: 50, over: false });
});
