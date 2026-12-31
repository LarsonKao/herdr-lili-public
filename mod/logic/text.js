/** JSON as people save it: Notepad may put a mark in front. Undefined when it cannot be read. */
export function readJson(text) {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    return undefined;
  }
}

/** Puts `values` where `text` has their names in braces. */
export const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (whole, word) => (Object.hasOwn(values, word) ? String(values[word]) : whole));
