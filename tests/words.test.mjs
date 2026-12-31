import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { TOPICS } from "../mod/logic/packs.js";
import { NAMES, THEME, colorsFor, setColors } from "../mod/logic/colors.js";
import { problemText, setWords, word } from "../mod/logic/words.js";

const at = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => JSON.parse(readFileSync(at(path), "utf8"));
const ours = read("content/words/zh-Hant.json"), colors = read("content/colors.json"), theme = read("theme/lili.json").colors;
const packs = readFileSync(at("mod/logic/packs.js"), "utf8");
const code = ["mod", "mod/logic"].flatMap((folder) => readdirSync(at(folder)).filter((name) => name.endsWith(".js")).map((name) => [name, readFileSync(at(`${folder}/${name}`), "utf8")]));

test("every text the code asks for is there", () => {
  let asked = 0;
  for (const [name, text] of code) for (const [, key] of text.matchAll(/\bword\("([^"]+)"/g)) { asked++; assert.ok(ours[key], `${name}: ${key}`); }
  assert.ok(asked > 40, String(asked));
  // Asked for by a name put together.
  for (const status of ["blocked", "working", "done", "idle"]) assert.ok(ours[`status.${status}`], status);
  for (const topic of Object.keys(TOPICS)) assert.ok(ours[`topic.${topic}`], topic);
  for (const [, code] of packs.matchAll(/code: "(\w+)"/g)) assert.ok(ours[`problem.${code}`], code);
});
test("no text for people and no color is left in the code", () => {
  for (const [name, text] of code) {
    const bare = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.doesNotMatch(bare, /\p{Script=Han}/u, name); assert.doesNotMatch(bare, /#[0-9a-f]{6}/i, name);
  }
});
test("another language's gaps are filled from ours", () => {
  setWords({ a: "甲 {n}", b: "乙" }, { a: "A {n}", b: 5, c: "C" });
  assert.deepEqual([word("a", { n: 3 }), word("b"), word("c"), word("gone")], ["A 3", "乙", "C", "gone"]);
  setWords({ a: "甲" }, undefined); assert.equal(word("a"), "甲");
});
test("colors.json has exactly the colors the code uses", () => assert.deepEqual([...Object.keys(THEME), ...Object.keys(colors)], NAMES));
test("a color is a code or a theme color, with a strength", () => {
  setColors({ warn: "#111111", line: "gold 1f" }, { warn: "#222222cc", line: "nonsense", ring: 5 });
  const c = colorsFor({ ...theme, foreground: "#e8e4ef" });
  assert.deepEqual([c.warn, c.line, c.gold, c.ring], ["#222222cc", "#e6c98a1f", "#e6c98a", "#a98bff"]);
});
test("ours look as they did in the code", () => {
  setColors(colors);
  const c = colorsFor({ ...theme, foreground: "#e8e4ef" });
  assert.deepEqual([c.frame, c.frameLine, c.rule, c.quoteEdge, c.line, c.warn, c.tick], ["#0a0a0c", "#e6c98a2e", "#e6c98a33", "#e6c98a24", "#e6c98a1f", "#ff8fc0", "#e6c98a"]);
});
test("without colors.json everything still has a color", () => {
  setColors(undefined, undefined);
  for (const [name, value] of Object.entries(colorsFor({ ...theme, foreground: "#e8e4ef" }))) assert.match(value, /^#[0-9a-f]{6,8}$/, name);
});
test("a problem reads as a sentence", () => {
  setWords(ours);
  assert.equal(problemText({ code: "missing", n: 3, files: [] }), "缺少 3 張圖");
  assert.equal(problemText({ code: "word", topic: "done", word: "t" }), "「完成」的台詞不能用 {t}");
});
