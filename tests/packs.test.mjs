import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { shorten } from "../mod/logic/mind.js";
import { LIGHTS, TOPICS, catalog, pick, readBackground, readCharacter } from "../mod/logic/packs.js";
import { fromOptions } from "../mod/logic/settings.js";
import { fill } from "../mod/logic/text.js";
import { scan } from "../mod/scan.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const layout = JSON.parse(readFileSync(join(ROOT, "layout/lili.json"), "utf8"));

// The content folder as installed, with only our packs.
const home = mkdtempSync(join(tmpdir(), "lili-packs-"));
process.on("exit", () => rmSync(home, { recursive: true, force: true }));
cpSync(join(ROOT, "content"), join(home, "builtin"), { recursive: true });
const found = scan(home), ours = catalog(found);
const SIZES = [...found.characters, ...found.backgrounds].flatMap(({ pictures }) => Object.entries(pictures));
const at = (options, packs = ours) => pick(packs, fromOptions(options));

test("no choice, or one we no longer know, is Lili in her sweater before the screens", () => {
  for (const o of [{}, { character: "gone", background: "gone" }, { character: "toString", background: "toString" }]) {
    const { look, room } = at(o);
    assert.equal(look.art, "lili/builtin/characters/lili/knit"); assert.equal(look.name, "梨梨"); assert.equal(room.image, "lili/builtin/backgrounds/wall/room.png");
  }
});
test("a choice brings its own pictures, name and place", () => {
  const { look, room } = at({ character: "xingyao_dress", background: "cafe" });
  assert.deepEqual([look.art, look.name, look.short], ["lili/builtin/characters/xingyao/dress", "星遙", "星"]);
  assert.equal(room.image, "lili/builtin/backgrounds/cafe/cafe.png");
});
test("Lili talks the same in either outfit", () => {
  assert.equal(at({ character: "lili_dress" }).look.art, "lili/builtin/characters/lili/dress");
  assert.equal(at({ character: "lili_dress" }).look.lines, at({}).look.lines);
});
test("all of ours are good, in this order", () => {
  assert.deepEqual([ours.characters.broken, ours.backgrounds.broken], [[], []]);
  assert.deepEqual(ours.characters.list.map(({ id, outfits }) => [id, ...outfits.map((o) => `${o.id} ${o.name}`)]), [["lili", "knit 毛衣", "dress 小洋裝"], ["xingyao", "dress 星空禮服", "knit 針織外套"]]);
  assert.deepEqual(ours.backgrounds.list.map(({ id, name, dust, lights }) => [id, name, dust, lights.length]), [["wall", "螢幕牆", ["gold", "pink"], 3], ["cafe", "深夜咖啡店", ["gold", "gold"], 3]]);
  for (const [path, size] of SIZES) if (/-[123]\.png$/.test(path)) assert.deepEqual(size, [640, 960], path);
  for (const color of LIGHTS) assert.ok(existsSync(join(ROOT, `mod/art/glow-${color}.png`)), color);
});
// Lines a text takes in her speech box: 202 px at size 13.5. Latin words move to the next line whole.
const wide = (s) => [...s].reduce((sum, ch) => sum + (ch > "\u2000" ? 1 : 0.55), 0);
function linesOf(text) {
  const BOX = 202 / 13.5;
  let count = 1, used = 0;
  for (const word of text.match(/[!-~]+|[^!-~]/g)) for (const piece of wide(word) > BOX ? word : [word]) {
    if (used + wide(piece) > BOX) { count++; used = 0; }
    used += wide(piece);
  }
  return count;
}
test("everyone has three sentences for everything, and any tab name leaves them within three lines", () => {
  const NAMES = ["a", "workspace 的 dashboard", "workspace 的 dashboard-v2", "gamma 的 some-task", "x".repeat(56), "超級長的中文名稱".repeat(4), "a b c d ".repeat(8)];
  for (const { lines } of ours.characters.list) for (const topic of Object.keys(TOPICS)) {
    assert.ok(lines[topic].length >= 3);
    for (const line of lines[topic]) for (const name of NAMES) {
      const text = fill(line, { name: shorten(name), t: "43 分鐘", n: 100, win: "5 小時" });
      assert.doesNotMatch(text, /[{}]|undefined/); assert.ok(linesOf(text) <= 3, text);
    }
  }
});
test("the layout starts with the first background, and leaves choosing to us", () => {
  assert.equal(layout.options, undefined); assert.equal(layout.background.image, at({}).room.image); assert.equal(layout.toast, "lili");
});
test("what Herdr's settings page offered before is still known", () => {
  assert.deepEqual(["lili_knit", "lili_dress", "xingyao_dress", "xingyao_knit"].map((character) => at({ character }).look).map(({ id, outfit }) => `${id}_${outfit}`), ["lili_knit", "lili_dress", "xingyao_dress", "xingyao_knit"]);
});

// Rules, on a pack made up here.
const PICTURES = Object.fromEntries(["need", "done", "work", "idle"].flatMap((pose) => [1, 2, 3].map((n) => [`a/${pose}-${n}.png`, [640, 960]])));
const LINES = Object.fromEntries(Object.keys(TOPICS).map((topic) => [topic, ["好"]]));
const WHO = { name: "小明", outfits: [{ id: "a", name: "甲" }], lines: LINES };
const character = (change = {}, pictures = PICTURES) => readCharacter({ id: "ming", own: true, config: JSON.stringify({ ...WHO, ...change }), pictures });
const codes = ({ problems }) => problems.map(({ code }) => code);
const without = (key) => Object.fromEntries(Object.entries(PICTURES).filter(([path]) => path !== key));

test("a complete pack is good; what may be left out is filled in", () => {
  const { pack, problems } = character();
  assert.deepEqual(problems, []);
  assert.deepEqual([pack.short, pack.about, pack.motion, pack.outfits], ["小", "", {}, [{ id: "a", name: "甲", art: "lili/characters/ming/a", face: "lili/characters/ming/a/idle-1.png" }]]);
  assert.equal(character({}, { ...PICTURES, "a/thumb.png": [320, 480] }).pack.outfits[0].face, "lili/characters/ming/a/thumb.png");
});
test("each thing wrong with a character is named", () => {
  const cases = [[{ name: " " }, "name"], [{ lines: { ...LINES, done: [] } }, "lines"], [{ lines: undefined }, "lines"], [{ lines: { ...LINES, done: ["{t}"] } }, "word"],
    [{ outfits: [] }, "outfits"], [{ outfits: [{ id: "a" }] }, "outfit"], [{ outfits: [{ id: "b", name: "乙" }] }, "missing"], [{ motion: { need: [[4, 100]] } }, "motion"]];
  for (const [change, code] of cases) { const r = character(change); assert.equal(r.pack, null); assert.equal(codes(r)[0], code, JSON.stringify(change)); }
  assert.deepEqual(character({}, without("a/idle-3.png")).problems, [{ code: "missing", n: 1, files: ["a/idle-3.png"] }]);
  assert.deepEqual(codes(character({}, { ...PICTURES, "a/idle-3.png": [900, 900] })), ["shape"]);
  assert.deepEqual(character({}, { ...PICTURES, "a/idle-3.png": [1000, 1500] }).problems, []);
  assert.deepEqual(codes(readCharacter({ id: "x", own: true, config: null, pictures: {} })), ["noConfig"]);
  for (const config of ["{", "[]", "null"]) assert.deepEqual(codes(readCharacter({ id: "x", own: true, config, pictures: {} })), ["badConfig"]);
});
test("each thing wrong with a background is named", () => {
  const read = (change, pictures = { "b.jpg": null }) => readBackground({ id: "b", own: true, config: JSON.stringify({ name: "乙", image: "b.jpg", ...change }), pictures });
  assert.deepEqual([read({}).pack.lights, read({}).pack.dust, read({}).pack.image], [[], [], "lili/backgrounds/b/b.jpg"]);
  assert.deepEqual(codes(read({}, {})), ["image"]); assert.deepEqual(codes(read({ image: "toString" })), ["image"]); assert.deepEqual(codes(read({ dust: ["blue"] })), ["dust"]);
  const light = { color: "gold", left: 0, up: 0, size: 10, period: 1000 };
  assert.deepEqual(codes(read({ lights: [light] })), []);
  for (const bad of [{ color: "blue" }, { size: "10" }, { period: 0 }]) assert.deepEqual(codes(read({ lights: [{ ...light, ...bad }] })), ["lights"]);
});

// The catalog, with the person's packs beside ours.
const mine = (id, change = {}, pictures = PICTURES) => ({ id, own: true, config: typeof change === "string" ? change : JSON.stringify({ ...WHO, ...change }), pictures });
const withMine = (...packs) => catalog({ ...found, characters: [...found.characters, ...packs] });

test("the person's packs come after ours, a broken one is only told about", () => {
  const { list, broken } = withMine(mine("zed"), mine("bad", "{"), mine("half", {}, without("a/need-1.png"))).characters;
  assert.deepEqual(list.map(({ id }) => id), ["lili", "xingyao", "zed"]);
  assert.deepEqual(broken.map(({ id, name, problems }) => [id, name, problems[0].code]), [["bad", "bad", "badConfig"], ["half", "小明", "missing"]]);
});
test("the person's pack takes the place of ours; once broken, ours is back", () => {
  assert.equal(at({}, withMine(mine("lili"))).look.name, "小明");
  assert.deepEqual(withMine(mine("lili")).characters.list.map(({ id }) => id), ["lili", "xingyao"]);
  const packs = withMine(mine("lili", "{"));
  assert.equal(at({}, packs).look.name, "梨梨"); assert.equal(packs.characters.broken[0].own, true);
});
test("what was chosen but broke gives way to the first, and is back once repaired", () => {
  const chosen = { character: "zed", outfits: { zed: "a", lili: "dress" } };
  assert.equal(pick(withMine(mine("zed")), chosen).look.id, "zed");
  const { look } = pick(withMine(mine("zed", "{")), chosen);
  assert.deepEqual([look.id, look.outfit], ["lili", "dress"]);
});
test("before the first scan a pack of their own is awaited, not replaced", () => {
  assert.deepEqual(pick(ours, { character: "zed", background: "海邊" }, false), { look: null, room: null });
  assert.equal(pick(ours, { character: "xingyao", background: null }, false).look.id, "xingyao"); assert.equal(pick(ours, {}, false).room.id, "wall");
});
test("with nothing found there is nobody, and nothing breaks", () => {
  for (const nothing of [null, undefined, {}]) assert.deepEqual(pick(catalog(nothing), {}), { look: null, room: null });
});
test("the scan skips stray files and hidden folders, and takes Chinese names", () => {
  const root = mkdtempSync(join(tmpdir(), "lili-scan-"));
  try {
    mkdirSync(join(root, "characters/星遙 二號/外套"), { recursive: true }); mkdirSync(join(root, "characters/.git"));
    writeFileSync(join(root, "characters/readme.txt"), "x"); writeFileSync(join(root, "characters/星遙 二號/character.json"), "{}");
    cpSync(join(ROOT, "content/characters/lili/knit/need-1.png"), join(root, "characters/星遙 二號/外套/need-1.png"));
    assert.deepEqual(scan(root), { characters: [{ id: "星遙 二號", own: true, config: "{}", pictures: { "外套/need-1.png": [640, 960] } }], backgrounds: [] });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
