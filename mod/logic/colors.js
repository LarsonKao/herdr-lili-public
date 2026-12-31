/** Our names for the colors of Herdr's theme. */
export const THEME = { gold: "done", violet: "accent", pink: "working", red: "blocked", text: "foreground", soft: "muted", dim: "dim",
  flat: "idle", hover: "hover", selected: "selected", border: "border" };

// Every color of our own, and the theme's that stands in while, or when, colors.json cannot be read.
const OWN = { fresh: "text", ring: "violet", warn: "pink", mark: "text", tick: "gold", track: "border", frame: "border", frameEdge: "gold", frameLine: "gold", rule: "gold",
  quote: "border", quoteEdge: "border", panel: "border", line: "border", meterFrom: "violet", meterTo: "pink", slot: "border", sheen: "text", tip: "text" };
export const NAMES = [...Object.keys(THEME), ...Object.keys(OWN)];

// "#rrggbb", "#rrggbbaa", or a theme color by our name, with its strength behind it: "gold 2e".
function parse(value) {
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return { code: value };
  const [, name, alpha = ""] = /^(\w+)(?: ([0-9a-f]{2}))?$/i.exec(value) ?? [];
  return Object.hasOwn(THEME, name ?? "") ? { theme: THEME[name], alpha } : null;
}

let own = [], kept = { key: null };

/** `changed`: the person's, by name; what is not a color is passed over. */
export function setColors(base, changed) {
  own = Object.entries(OWN).map(([name, spare]) => [name, parse(changed?.[name]) ?? parse(base?.[name]) ?? parse(spare)]);
  kept = { key: null };
}
setColors();

/** All colors by our names, for Herdr's `theme()`. Every row asks several times a draw, so the last answer is kept. */
export function colorsFor(theme) {
  const key = Object.values(THEME).map((name) => theme[name]).join();
  if (key === kept.key) return kept.all;
  const all = {};
  for (const [name, key] of Object.entries(THEME)) all[name] = theme[key];
  for (const [name, { code, theme: key, alpha }] of own) all[name] = code ?? (alpha ? theme[key].slice(0, 7) + alpha : theme[key]);
  kept = { key, all };
  return all;
}
