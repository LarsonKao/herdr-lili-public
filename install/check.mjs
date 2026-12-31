// `node install/check.mjs <folder>...`: says what is wrong with a character or background you are making.
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { readBackground, readCharacter } from "../mod/logic/packs.js";
import { problemText, setWords } from "../mod/logic/words.js";
import { CONFIGS, readPack } from "../mod/scan.mjs";

setWords(JSON.parse(readFileSync(new URL("../content/words/zh-Hant.json", import.meta.url), "utf8")));
const READ = { characters: readCharacter, backgrounds: readBackground };

/** @returns the lines to print, and whether it is good. */
function check(folder) {
  if (!existsSync(folder)) return { good: false, lines: [`${folder}：找不到這個資料夾`] };
  const kind = Object.keys(CONFIGS).find((kind) => existsSync(join(folder, CONFIGS[kind])));
  if (!kind) return { good: false, lines: [`${folder}：裡面沒有 ${Object.values(CONFIGS).join("，也沒有 ")}`] };
  const { pack, problems } = READ[kind]({ id: basename(resolve(folder)), own: true, ...readPack(folder, kind) });
  if (pack) return { good: true, lines: [`${folder}：合格（${pack.name}）`] };
  return { good: false, lines: [`${folder}：不合格`, ...problems.flatMap((problem) => [`  - ${problemText(problem)}`, ...(problem.files ?? []).map((file) => `      ${file}`)])] };
}

const folders = process.argv.slice(2);
if (!folders.length) {
  console.error("用法：node install/check.mjs <角色或背景的資料夾>");
  process.exit(1);
}
const results = folders.map(check);
for (const { lines } of results) console.log(lines.join("\n"));
process.exit(results.every(({ good }) => good) ? 0 : 1);
