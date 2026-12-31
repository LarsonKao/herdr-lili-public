import { existsSync, readFileSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const slashes = (path) => path.replaceAll("\\", "/");
const HOME = slashes(homedir());

export const HERDR = slashes(process.env.HERDR_APP_HOME || join(HOME, ".config/herdr-app"));
export const OURS = `${HOME}/.config/herdr-ui`;
export const CONFIG = `${OURS}/config.json`;
export const STATE = `${HOME}/.local/state/herdr-ui`;
export const CLAUDE_SETTINGS = `${HOME}/.claude/settings.json`;
export const TARGETS = { layout: `${HERDR}/layouts/lili.json`, theme: `${HERDR}/themes/lili.json`, mod: `${HERDR}/mods/lili` };

const SCRIPT = `${OURS}/statusline/main.mjs`;
const BACKUPS = `${OURS}/backup`;

/** Our folder in Herdr's home. What the person puts there stays, whatever we install or remove. */
export const CONTENT = `${HERDR}/lili`;
export const SETTINGS = `${CONTENT}/settings.json`;

/** Known by its script: the rest of the command may have been edited since. */
export const isOurs = (command) => slashes(command ?? "").includes(SCRIPT);
export const ourCommand = (node) => `"${node}" "${SCRIPT}"`;

/** The status line from before ours: as kept in the config, else from the newest backup that has one. */
export function originalFrom(config) {
  if (config.originalStatusLine) return config.originalStatusLine;
  const names = existsSync(BACKUPS) ? readdirSync(BACKUPS).sort().reverse() : [];
  for (const name of names) {
    try {
      const { statusLine } = JSON.parse(readFileSync(join(BACKUPS, name), "utf8"));
      if (statusLine && !isOurs(statusLine.command)) return statusLine;
    } catch {
      // A broken backup: try the one before.
    }
  }
  return null;
}

export const toJson = (value) => JSON.stringify(value, null, 2) + "\n";

const words = (command) => (command ?? "").match(/"[^"]*"|\S+/g)?.map((word) => word.replace(/^"|"$/g, "")) ?? [];

export const ccPathFrom = (command) => words(command).find((word) => /ccstatusline\.js$/i.test(word)) ?? null;
/** Behind the links: fnm and the like give every terminal a temporary folder of its own. */
export function nodePath(execPath, resolve) {
  try {
    return resolve(execPath);
  } catch {
    return execPath;
  }
}

/** The node the current command names, if it is still there; else `fallback`. */
export const nodeFrom = (command, fallback) => words(command).find((word) => /(^|[\\/])node(\.exe)?$/i.test(word) && /[\\/]/.test(word) && existsSync(word)) ?? fallback;

// Two lines of our theme's own; Herdr paints a name it does not know in magenta.
const STANDINS = { hairline: "border", focusline: "accent" };

/** The layout with `theme` ({name, colors}) and the picture behind the window put in. */
export function dressed(layout, theme, image) {
  const text = JSON.stringify({ ...layout, theme: theme.name, background: { ...layout.background, image } });
  return JSON.parse(text.replace(/"(hairline|focusline)"/g, (whole, name) => (theme.colors[name] ? whole : `"${STANDINS[name]}"`)));
}

/** `original` is what was there before, or null when it is already ours. */
export function switchStatusline(settings, ourCommand) {
  const original = settings.statusLine;
  if (original?.command === ourCommand) return { settings, original: null };
  return { settings: { ...settings, statusLine: { ...original, command: ourCommand } }, original };
}

/** Puts the original back, unless someone has chosen another status line since. */
export function restoreStatusline(settings, ourCommand, original) {
  return settings.statusLine?.command === ourCommand ? { ...settings, statusLine: original } : settings;
}
