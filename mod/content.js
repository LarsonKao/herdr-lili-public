import { appHome, exec, home, readTextFile, setShared, shared, watchFolder, writeTextFile } from "herdr";
import { withBackground, withChoice } from "./logic/choice.js";
import { setColors } from "./logic/colors.js";
import { catalog, pick } from "./logic/packs.js";
import { DEFAULTS, readSettings } from "./logic/settings.js";
import { readJson } from "./logic/text.js";
import { setWords } from "./logic/words.js";

const FOLDER = "lili";
const QUIET = 400; // ms without a change before reading: copying a folder reports every 150 or so

/** Every copy of the mod draws again. */
const redraw = () => setShared("lili.changed", Date.now());

/** What the person's files say. Every part reads it; the sidebar and the picker keep it up to date. Nothing is drawn before `ready`. */
export const content = { settings: DEFAULTS, catalog: catalog(null), ready: false, ours: false, scanned: false };

/** Who and where to show now. */
export const current = () => pick(content.catalog, content.settings, content.scanned);

const ours = (path) => readTextFile(`${appHome()}/${FOLDER}/${path}`).catch(() => "");

let loading = null, last = "";

/** The first reading, shared by every copy of the mod: whoever comes first starts it. */
export const loaded = () => (loading ??= readFiles(null).catch(() => {}).then(() => { content.ready = true; }));

/** Everything but the scan. `found`: what the last one said; without it, ours as listed when they were installed.
 * @returns whether anything is different now */
async function readFiles(found) {
  const given = readSettings((await ours("settings.json")) || "{}"), settings = given ?? content.settings;
  content.ours = given !== null;
  const base = readJson(await ours("builtin/words/zh-Hant.json"));
  const chosen = readJson(await ours(`words/${settings.words}.json`)) ?? readJson(await ours(`builtin/words/${settings.words}.json`));
  const colors = readJson(await ours("builtin/colors.json"));
  found ??= readJson(await ours("builtin/index.json"));
  const now = JSON.stringify([settings, base, chosen, colors, found]);
  if (now === last) return false;
  last = now;
  setWords(base, chosen);
  setColors(colors, settings.colors);
  Object.assign(content, { settings, catalog: catalog(found) });
  return true;
}

/** Puts the chosen background behind the window. It is a line in the layout's file, and Herdr shows it as soon as that changes. */
async function showBackground() {
  if (!content.ours) return; // our settings could not be read, so nobody knows what was chosen
  const { room } = current(); // none while a background of their own is still to be found
  const path = `${appHome()}/layouts/${shared("layout") ?? "lili"}.json`;
  const text = await readTextFile(path).catch(() => "");
  const next = room && withBackground(text, room.image);
  if (next) await writeTextFile(path, next, text); // fails when someone else just wrote it
}

/** Takes a choice from the picker: `{character, outfit}` or `{background}`. @returns null, or the key of what to tell the person */
export async function choose(choice) {
  try {
    const path = `${appHome()}/${FOLDER}/settings.json`;
    const text = await readTextFile(path).catch(() => null);
    const next = withChoice(text ?? "{}", choice);
    if (!next) return "looks.broken";
    await (text === null ? writeTextFile(path, next) : writeTextFile(path, next, text));
    content.settings = readSettings(next);
    content.ours = true;
    redraw();
    await showBackground();
    return null;
  } catch {
    return "looks.retry";
  }
}

/** Reads the files again after each change under our folder in Herdr's home. */
export class Follower {
  constructor() {
    this.watching = false;
    this.turn = 0;
    this.reading = false;
    this.again = false;
    this.found = null; // what the last good scan said
  }

  start(cx) {
    this.watch(cx);
    this.read(cx);
    // The folder may not exist yet, or have been replaced.
    cx.timer.every(30000, (cx) => { if (!this.watching) this.watch(cx); });
  }

  watch(cx) {
    this.watching = true;
    cx.spawn(async (cx) => {
      try {
        for (;;) {
          await watchFolder(`${appHome()}/${FOLDER}`);
          const turn = ++this.turn;
          cx.timer.after(QUIET, (cx) => { if (turn === this.turn) this.read(cx); });
        }
      } catch {
        this.watching = false;
      }
    });
  }

  /** One reading at a time; a change during it means one more. */
  read(cx) {
    this.again = this.reading;
    if (this.reading) return;
    this.reading = true;
    cx.spawn(async (cx) => {
      try {
        await loaded();
        this.found = (await this.scan()) ?? this.found;
        const first = !content.scanned;
        content.scanned = true;
        if ((await readFiles(this.found)) || first) redraw();
        await showBackground().catch(() => {}); // the picker and the sidebar both read: the other one wrote it first
      } finally {
        this.reading = false;
        if (this.again) this.read(cx);
      }
    });
  }

  async scan() {
    try {
      const node = readJson(await readTextFile(`${home()}/.config/herdr-ui/config.json`).catch(() => ""))?.node ?? "node";
      const { code, stdout } = await exec(node, [`${appHome()}/mods/lili/scan.mjs`, `${appHome()}/${FOLDER}`], { timeout: 10000 });
      return code === 0 ? (readJson(stdout) ?? null) : null;
    } catch {
      return null;
    }
  }
}
