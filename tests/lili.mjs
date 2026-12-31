import { readFileSync } from "node:fs";
import * as mind from "../mod/logic/mind.js";
import { setWords } from "../mod/logic/words.js";

setWords(JSON.parse(readFileSync(new URL("../content/words/zh-Hant.json", import.meta.url), "utf8")));

const linesOf = (id) => JSON.parse(readFileSync(new URL(`../content/characters/${id}/character.json`, import.meta.url), "utf8")).lines;
export const LINES = { lili: linesOf("lili"), xingyao: linesOf("xingyao") };

/** Speaks as Lili unless told otherwise. */
export class Mind extends mind.Mind {
  update(given) { return super.update({ lines: LINES.lili, ...given }); }
}
