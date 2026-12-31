import { test } from "node:test";
import assert from "node:assert/strict";
import { callName, shorten, span } from "../mod/logic/mind.js";
import { LINES, Mind } from "./lili.mjs";

const M = 60000;
const A = (o) => ({ address: "t1", pane: "p1", space: "workspace", tab: "some-check", status: "idle", since: 0, context: null, ...o });
const none = { fiveHour: null, week: null };
const done = A({ address: "t2", status: "done" }), work = A({ address: "t3", status: "working" }), idle = A({ address: "t4" });
const scene = (agents) => new Mind().update({ now: 0, usage: none, agents }).scene;

test("someone waiting beats everything, longest first", () => {
  const r = new Mind().update({ now: 10 * M, usage: none, agents: [A({ address: "t2", tab: "late", status: "blocked", since: 8 * M }), A({ pane: "p9", status: "blocked", since: 6 * M }), A({ address: "t3", tab: "other", status: "done" })] });
  assert.deepEqual(r, { scene: "need", key: `need:t1:${6 * M}`, pane: "p9", text: "欸，some-check 等你 4 分鐘了啦！快去看一下……我才沒在擔心。" });
});
test("done, then working, then idle", () =>
  assert.deepEqual([scene([done, work]), scene([work, idle]), scene([idle]), scene([])], ["done", "work", "idle", "idle"]));
test("the first one to finish is named first, and opens on a click", () => {
  const r = new Mind().update({ now: 9 * M, usage: none, agents: [A({ tab: "b", pane: "pb", status: "done", since: 5 * M }), A({ address: "t2", tab: "a", pane: "pa", status: "done", since: 2 * M })] });
  assert.equal(r.pane, "pa"); assert.match(r.text, /^a 好了喔/);
});
test("working says how many", () =>
  assert.equal(new Mind().update({ now: 0, usage: none, agents: [work, { ...work, address: "t9" }, idle] }).text, "2 個在跑，我看著啦，不用謝。"));
test("opening Herdr with agents already over 50% stays quiet", () => {
  assert.equal(new Mind().update({ now: 0, usage: none, agents: [A({ context: 68 })] }).scene, "idle");
  // Records are read a moment after the first frame.
  const m = new Mind();
  m.update({ now: 0, usage: none, agents: [A({ context: null })] });
  assert.equal(m.update({ now: 1, usage: { fiveHour: { used: 95, state: "ok", resetsAt: 9 * M }, week: null }, agents: [A({ context: 68 })] }).scene, "idle");
});
test("crossing 50% is said once, for a minute, and again after a drop", () => {
  const m = new Mind(), at = (now, context) => m.update({ now, usage: none, agents: [A({ context })] });
  at(0, 49); assert.match(at(1, 50).text, /50%/); assert.equal(at(1, 50).pane, "p1");
  assert.equal(at(61001, 55).scene, "idle"); assert.equal(at(61002, 60).scene, "idle");
  at(61003, 5); assert.match(at(61004, 51).text, /51%/);
});
test("a reminder's minute runs on behind someone waiting", () => {
  const m = new Mind(), at = (now, context, status = "idle") => m.update({ now, usage: none, agents: [A({ context, status })] });
  at(0, 49); assert.match(at(1, 52, "blocked").text, /等你/);
  assert.match(at(30000, 52).text, /52%/); assert.equal(at(61001, 52).scene, "idle");
});
test("90% of the 5 hour limit is said once per window", () => {
  const m = new Mind(), reset = 43 * M + 1000;
  const at = (now, used, resetsAt = reset) => m.update({ now, agents: [], usage: { fiveHour: { used, elapsed: 80, state: "ok", resetsAt }, week: null } });
  assert.equal(at(0, 89).scene, "idle");
  const r = at(1000, 91);
  assert.equal(r.scene, "need"); assert.equal(r.pane, null);
  assert.match(r.text, /5 小時額度/); assert.match(r.text, /91%/); assert.match(r.text, /43 分鐘/);
  assert.equal(at(61000, 92).scene, "idle"); assert.equal(at(62000, 95).scene, "idle");
  assert.equal(at(63000, 93, reset + 300 * M).scene, "need");
});
test("duplicate tab names get their space", () => {
  assert.equal(callName(A({ tab: "dashboard" }), [A({ tab: "dashboard" }), A({ address: "t2", tab: "dashboard", space: "beta" })]), "workspace 的 dashboard");
  assert.equal(callName(A(), [A(), A({ address: "t2", tab: "dashboard" })]), "some-check");
});
test("the sentence stays while the same thing goes on", () => {
  const m = new Mind(), at = (now) => m.update({ now, usage: none, agents: [A({ status: "blocked", since: 0 })] }).text;
  assert.deepEqual([at(M), at(2 * M), at(3 * M)].map((s) => s.replace(/\d+ 分鐘/, "N")), Array(3).fill("欸，some-check 等你 N了啦！快去看一下……我才沒在擔心。"));
  assert.match(at(3 * M), /3 分鐘/);
});
test("a new event gets the next sentence, an interrupted one keeps its own", () => {
  const m = new Mind(), at = (...agents) => m.update({ now: M, usage: none, agents }).text;
  const first = at(done);
  at(done, A({ status: "blocked" }));
  assert.equal(at(done), first);
  assert.notEqual(at({ ...done, since: 5 }), first);
});
test("working again is said differently", () => {
  const m = new Mind(), at = (...agents) => m.update({ now: M, usage: none, agents }).text;
  const first = at(work); at(idle);
  assert.notEqual(at(work), first);
});
test("time words", () => assert.deepEqual([0, 4 * M, 59 * M, 60 * M, 150 * M].map(span), ["1 分鐘", "4 分鐘", "59 分鐘", "1 小時", "2 小時"]));
test("someone else tells the same news in her own words at once", () => {
  const m = new Mind(), at = (who) => m.update({ now: 4 * M, usage: none, agents: [A({ status: "blocked" })], lines: LINES[who] });
  const lili = at("lili"), other = at("xingyao");
  assert.deepEqual([other.key, other.pane, other.scene], [lili.key, lili.pane, lili.scene]);
  assert.equal(other.text, "欸你看，some-check 那顆星在閃……啊，是它在等你啦，4 分鐘了喔。");
  assert.equal(at("lili").text, lili.text);
});
test("a name too long for the box is cut, an ordinary one is not", () => {
  assert.equal(shorten("workspace 的 dashboard"), "workspace 的 dashboard");
  assert.match(shorten("x".repeat(56)), /^x+…$/);
  const r = new Mind().update({ now: 0, usage: none, agents: [A({ tab: "y".repeat(56), status: "done" })] });
  assert.match(r.text, /^y+… 好了喔/); assert.equal(r.pane, "p1");
});
test("the reminder follows the limit that was set", () => {
  const m = new Mind(), at = (now, context) => m.update({ now, usage: none, agents: [A({ context })], limits: { contextLimit: 70, usageLimit: 90 } });
  at(0, 40); assert.equal(at(1, 69).scene, "idle"); assert.match(at(2, 70).text, /70%/);
});
test("so does the one about usage", () => {
  const m = new Mind(), at = (used) => m.update({ now: 0, agents: [], limits: { contextLimit: 50, usageLimit: 60 }, usage: { fiveHour: { used, state: "ok", resetsAt: M }, week: null } });
  at(59); assert.match(at(60).text, /60%/);
});
