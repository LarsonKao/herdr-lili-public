import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const home = mkdtempSync(join(tmpdir(), "lili-check-"));
after(() => rmSync(home, { recursive: true, force: true }));
const run = (...folders) => spawnSync(process.execPath, [join(ROOT, "install/check.mjs"), ...folders], { encoding: "utf8" });

test("all of ours pass", () => {
  const r = run(...["characters/lili", "characters/xingyao", "backgrounds/wall", "backgrounds/cafe"].map((path) => join(ROOT, "content", path)));
  assert.equal(r.status, 0, r.stdout); assert.equal(r.stdout.match(/合格（/g).length, 4);
});
test("a missing picture is named, and putting it back is enough", () => {
  const folder = join(home, "小貓"), picture = join(folder, "knit/idle-2.png"), aside = join(home, "aside.png");
  cpSync(join(ROOT, "content/characters/lili"), folder, { recursive: true });
  renameSync(picture, aside);
  let r = run(folder);
  assert.equal(r.status, 1); assert.match(r.stdout, /缺少 1 張圖/); assert.match(r.stdout, /knit\/idle-2\.png/);
  renameSync(aside, picture);
  r = run(folder);
  assert.equal(r.status, 0, r.stdout);
});
test("a sentence with a word it cannot use is explained", () => {
  const folder = join(home, "b"), file = join(folder, "character.json");
  cpSync(join(ROOT, "content/characters/lili"), folder, { recursive: true });
  const given = JSON.parse(readFileSync(file, "utf8"));
  given.lines.idle = ["{t}"]; writeFileSync(file, JSON.stringify(given));
  assert.match(run(folder).stdout, /「閒置」的台詞不能用 \{t\}/);
});
test("no folder, or one that is not a pack, fails with a reason", () => {
  assert.equal(run().status, 1); assert.match(run(join(home, "gone")).stdout, /找不到/); assert.match(run(home).stdout, /character\.json/);
});
