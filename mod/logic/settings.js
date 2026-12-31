import { readJson } from "./text.js";

/** What applies when settings.json does not say, or says something that makes no sense. */
/** `character`, `outfits` and `background` are ids; `pick` knows what to do when they are not there. */
export const DEFAULTS = { contextLimit: 50, usageLimit: 90, character: null, outfits: {}, background: null, words: "zh-Hant", theme: "lili", accountCommand: null, colors: {} };

const limit = (value, fallback) => (Number.isInteger(value) && value >= 1 && value <= 99 ? value : fallback);

const fileName = (value, fallback) => (typeof value === "string" && /^[^\\/:]+$/.test(value) ? value : fallback);
const name = (value) => (typeof value === "string" ? value : null);
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);

/** The person's settings from the file's text, each checked on its own. Null: not JSON at all, so keep what you had. */
export function readSettings(text) {
  const given = readJson(text) ?? null;
  if (!isObject(given)) return null;
  const command = given.accountCommand;
  return {
    contextLimit: limit(given.contextLimit, DEFAULTS.contextLimit),
    usageLimit: limit(given.usageLimit, DEFAULTS.usageLimit),
    character: name(given.character),
    outfits: isObject(given.outfits) ? given.outfits : {},
    background: name(given.background),
    words: fileName(given.words, DEFAULTS.words),
    theme: fileName(given.theme, DEFAULTS.theme),
    accountCommand: Array.isArray(command) && command.length > 0 && command.every((part) => typeof part === "string") ? command : null,
    colors: isObject(given.colors) ? given.colors : {},
  };
}

const LOOKS = { lili_knit: ["lili", "knit"], lili_dress: ["lili", "dress"], xingyao_dress: ["xingyao", "dress"], xingyao_knit: ["xingyao", "knit"] };

/** The choice made in Herdr's own settings page by earlier versions, as our settings have it; only what was chosen there. */
export function fromOptions({ character, background } = {}) {
  const [who, outfit] = Object.hasOwn(LOOKS, character) ? LOOKS[character] : [];
  return { ...(who && { character: who, outfits: { [who]: outfit } }), ...(["wall", "cafe"].includes(background) && { background }) };
}
