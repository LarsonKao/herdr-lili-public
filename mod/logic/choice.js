import { fromOptions, readSettings } from "./settings.js";
import { readJson } from "./text.js";

const pretty = (value) => JSON.stringify(value, null, 2) + "\n";

/** The settings file with a choice in it: `{character, outfit}` or `{background}`. Everything else in it stays. Null: it cannot be read. */
export function withChoice(text, { character, outfit, background }) {
  if (!readSettings(text)) return null;
  const given = readJson(text);
  if (background) return pretty({ ...given, background });
  const outfits = given.outfits !== null && typeof given.outfits === "object" && !Array.isArray(given.outfits) ? given.outfits : {};
  return pretty({ ...given, character, outfits: { ...outfits, [character]: outfit } });
}

/** `given` settings with what was chosen in Herdr's settings page before we had a picker, where they say nothing themselves. */
export function withOldChoice(given, options) {
  const { background, ...who } = fromOptions(options ?? {});
  return { ...given, ...(given.character === undefined && who), ...(given.background === undefined && background && { background }) };
}

/** The layout file with `image` behind the window. Null: it is there already, or this is not our layout. */
export function withBackground(text, image) {
  const layout = readJson(text);
  if (layout?.toast !== "lili" || layout.background?.image === image) return null;
  return pretty({ ...layout, background: { image, fit: "cover" } });
}
