import { NAMES } from "./colors.js";
import { readJson } from "./text.js";

/** Her four poses, three pictures each: `<outfit>/<pose>-<1..3>.png`. */
export const POSES = ["need", "done", "work", "idle"];
/** What she talks about, and what a sentence about it may have filled in. */
export const TOPICS = { need: ["name", "t"], done: ["name"], context: ["name", "n"], usage: ["win", "n", "t"], work: ["n"], idle: [] };
export const LIGHTS = ["violet", "pink", "gold"];
/** Who and where when nothing was chosen, or what was chosen cannot be used. */
export const FIRST = { characters: "lili", backgrounds: "wall" };

const isText = (value) => typeof value === "string" && value.trim() !== "";
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const text = (value) => (isText(value) ? value.trim() : "");

const steps = (value) => Array.isArray(value) && value.length > 0
  && value.every((step) => Array.isArray(step) && [1, 2, 3].includes(step[0]) && isNumber(step[1]) && step[1] > 0);

/** Every rule below adds to `problems`: `{code, ...values}`, worded by `problem.<code>` in the interface's texts. */
function judge({ config, pictures }, rules) {
  if (config === null) return { given: null, problems: [{ code: "noConfig" }] };
  const given = readJson(config);
  if (!isObject(given)) return { given: null, problems: [{ code: "badConfig" }] };
  const problems = [];
  if (!isText(given.name)) problems.push({ code: "name" });
  rules(given, pictures, problems);
  return { given, problems };
}

function characterRules(given, pictures, problems) {
  const lines = isObject(given.lines) ? given.lines : {};
  for (const [topic, words] of Object.entries(TOPICS)) {
    const said = Array.isArray(lines[topic]) ? lines[topic] : [];
    if (!said.length || !said.every(isText)) { problems.push({ code: "lines", topic }); continue; }
    const unknown = new Set(said.flatMap((line) => [...line.matchAll(/\{(\w+)\}/g)].map(([, word]) => word)).filter((word) => !words.includes(word)));
    for (const word of unknown) problems.push({ code: "word", topic, word });
  }
  const outfits = Array.isArray(given.outfits) ? given.outfits : [];
  if (!outfits.length) problems.push({ code: "outfits" });
  else if (!outfits.every((outfit) => isText(outfit?.id) && isText(outfit?.name))) problems.push({ code: "outfit" });
  else {
    const wanted = outfits.flatMap(({ id }) => POSES.flatMap((pose) => [1, 2, 3].map((n) => `${id}/${pose}-${n}.png`)));
    const missing = wanted.filter((path) => !pictures[path]);
    // 1% off is a rounded size, not another shape.
    const odd = wanted.filter((path) => pictures[path] && Math.abs((pictures[path][0] * 3) / (pictures[path][1] * 2) - 1) > 0.01);
    if (missing.length) problems.push({ code: "missing", n: missing.length, files: missing });
    if (odd.length) problems.push({ code: "shape", n: odd.length, files: odd });
  }
  if (given.motion !== undefined && !(isObject(given.motion) && Object.entries(given.motion).every(([pose, value]) => POSES.includes(pose) && steps(value)))) problems.push({ code: "motion" });
}

function backgroundRules(given, pictures, problems) {
  if (!isText(given.image) || !Object.hasOwn(pictures, given.image)) problems.push({ code: "image" });
  const lights = given.lights ?? [], dust = given.dust ?? [];
  if (!Array.isArray(lights) || !lights.every((light) => LIGHTS.includes(light?.color) && ["left", "up", "size", "period"].every((key) => isNumber(light[key])) && light.size > 0 && light.period > 0)) problems.push({ code: "lights" });
  if (!Array.isArray(dust) || !dust.every((name) => NAMES.includes(name))) problems.push({ code: "dust" });
}

/** @returns `{pack, problems}`; `pack` is null when there are problems. `art` paths are what Herdr's `image()` takes. */
export function readCharacter({ id, own, ...found }) {
  const { given, problems } = judge(found, characterRules);
  if (problems.length) return { pack: null, problems };
  const folder = `lili/${own ? "" : "builtin/"}characters/${id}`;
  return { problems, pack: { id, own, name: text(given.name), short: [...(text(given.short) || text(given.name))][0], about: text(given.about),
    lines: given.lines, motion: given.motion ?? {},
    outfits: given.outfits.map((outfit) => ({ id: outfit.id, name: text(outfit.name), art: `${folder}/${outfit.id}`,
      face: `${folder}/${outfit.id}/${found.pictures[`${outfit.id}/thumb.png`] ? "thumb" : "idle-1"}.png` })) } };
}

export function readBackground({ id, own, ...found }) {
  const { given, problems } = judge(found, backgroundRules);
  if (problems.length) return { pack: null, problems };
  return { problems, pack: { id, own, name: text(given.name), about: text(given.about), image: `lili/${own ? "" : "builtin/"}backgrounds/${id}/${given.image}`,
    size: found.pictures[given.image], lights: given.lights ?? [], dust: given.dust ?? [] } };
}

/**
 * What can be chosen, from what `scan.mjs` found: `{characters, backgrounds}`, each `{list, broken}`.
 * The person's pack takes the place of ours with the same id, unless it is broken: then ours stays, and theirs is told about.
 */
export function catalog(found) {
  const sort = (kind, read) => {
    const good = new Map(), broken = [];
    for (const item of found?.[kind] ?? []) { // ours come first
      const { pack, problems } = read(item);
      if (pack) good.set(pack.id, pack);
      else broken.push({ id: item.id, own: item.own, name: text(readJson(item.config ?? "")?.name) || item.id, problems });
    }
    const list = [...good.values()];
    return { list: [...list.filter(({ id }) => id === FIRST[kind]), ...list.filter(({ id }) => id !== FIRST[kind])], broken };
  };
  return { characters: sort("characters", readCharacter), backgrounds: sort("backgrounds", readBackground) };
}

const byId = ({ list }, id, first) => list.find((pack) => pack.id === id) ?? list.find((pack) => pack.id === first) ?? list[0] ?? null;

/** Who and where to show for `{character, outfits, background}`; null where there is nothing at all. `scanned` false: only our own
 * packs are known yet, so what was chosen and is not among them is null too: rather nobody for a moment than the wrong one. */
export function pick({ characters, backgrounds }, { character, outfits = {}, background }, scanned = true) {
  const sure = (got, wanted) => (scanned || !wanted || got?.id === wanted ? got : null);
  const who = sure(byId(characters, character, FIRST.characters), character);
  const outfit = who && (who.outfits.find(({ id }) => id === outfits[who.id]) ?? who.outfits[0]);
  return { look: who && { ...who, outfit: outfit.id, art: outfit.art }, room: sure(byId(backgrounds, background, FIRST.backgrounds), background) };
}
