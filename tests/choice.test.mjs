import { test } from "node:test";
import assert from "node:assert/strict";
import { withBackground, withChoice, withOldChoice } from "../mod/logic/choice.js";

test("a choice keeps everything else in the file, and what others wore", () => {
  const text = JSON.stringify({ contextLimit: 70, mine: 1, outfits: { lili: "dress" } });
  assert.deepEqual(JSON.parse(withChoice(text, { character: "xingyao", outfit: "knit" })), { contextLimit: 70, mine: 1, outfits: { lili: "dress", xingyao: "knit" }, character: "xingyao" });
  assert.deepEqual(JSON.parse(withChoice("{}", { background: "cafe" })), { background: "cafe" });
  assert.deepEqual(JSON.parse(withChoice('{"outfits":5}', { character: "a", outfit: "b" })), { outfits: { a: "b" }, character: "a" });
});
test("settings that cannot be read are never written over", () => assert.equal(withChoice("{ oops", { background: "cafe" }), null));
test("only the background of our own layout changes, and only when it has to", () => {
  const ours = { toast: "lili", theme: "x", background: { image: "a", fit: "cover" }, children: [1] };
  assert.deepEqual(JSON.parse(withBackground(JSON.stringify(ours), "b")), { ...ours, background: { image: "b", fit: "cover" } });
  assert.equal(withBackground(JSON.stringify(ours), "a"), null);
  for (const other of ['{"background":{"image":"x"}}', "", "{"]) assert.equal(withBackground(other, "b"), null);
});
test("the old choice fills in only what is not said", () => {
  const old = { character: "xingyao_knit", background: "cafe" };
  assert.deepEqual(withOldChoice({ usageLimit: 80 }, old), { usageLimit: 80, character: "xingyao", outfits: { xingyao: "knit" }, background: "cafe" });
  assert.deepEqual(withOldChoice({ character: "lili" }, old), { character: "lili", background: "cafe" });
  for (const none of [undefined, null, {}, { character: "gone" }]) assert.deepEqual(withOldChoice({}, none), {});
});
