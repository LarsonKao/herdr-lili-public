import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, readSettings } from "../mod/logic/settings.js";

test("an empty file is the defaults", () => assert.deepEqual(readSettings("{}"), DEFAULTS));
test("text that is not settings at all is told apart, so nobody acts on it", () => {
  for (const text of ["", "{", "null", "[]", "5", '"a"']) assert.equal(readSettings(text), null, text);
});
test("a limit is a whole number from 1 to 99; one bad value leaves the others alone", () => {
  for (const bad of [0, 100, 50.5, "70", null, true, -1]) assert.deepEqual(readSettings(JSON.stringify({ contextLimit: bad, usageLimit: 80 })), { ...DEFAULTS, usageLimit: 80 });
  for (const good of [1, 70, 99]) assert.equal(readSettings(JSON.stringify({ contextLimit: good })).contextLimit, good);
});
test("Notepad's mark in front is fine", () => assert.equal(readSettings('\uFEFF{"contextLimit":70}').contextLimit, 70));
test("names, a command and colors are taken only when they make sense", () => {
  const read = (given) => readSettings(JSON.stringify(given));
  assert.equal(read({ words: "en" }).words, "en"); assert.equal(read({ words: "../x" }).words, "zh-Hant"); assert.equal(read({ theme: "" }).theme, "lili");
  assert.deepEqual(read({ accountCommand: ["who", "--me"] }).accountCommand, ["who", "--me"]);
  for (const bad of ["who", [], [1]]) assert.equal(read({ accountCommand: bad }).accountCommand, null);
  assert.deepEqual(read({ colors: { warn: "#ff0000" } }).colors, { warn: "#ff0000" }); assert.deepEqual(read({ colors: [] }).colors, {});
});
