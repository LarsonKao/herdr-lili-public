// `node scan.mjs <folder>`: prints what is in the content folder, unjudged. Mods cannot list folders themselves.
import { closeSync, openSync, readFileSync, readSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const CONFIGS = { characters: "character.json", backgrounds: "background.json" };

// A PNG says its size at the start; anything else is just there.
function sizeOf(path) {
  const head = Buffer.alloc(24), file = openSync(path, "r");
  try {
    readSync(file, head, 0, 24, 0);
  } finally {
    closeSync(file);
  }
  return head.toString("latin1", 1, 4) === "PNG" ? [head.readUInt32BE(16), head.readUInt32BE(20)] : null;
}

const list = (folder) => { try { return readdirSync(folder); } catch { return []; } };
const isFolder = (path) => { try { return statSync(path).isDirectory(); } catch { return false; } };

/** One pack's folder: its settings file's text (null: none) and every picture with its size, by path inside the folder. */
export function readPack(folder, kind) {
  const pictures = {};
  const walk = (inside) => {
    for (const name of list(join(folder, inside))) {
      const path = inside ? `${inside}/${name}` : name;
      if (isFolder(join(folder, path))) { if (!inside) walk(path); } // outfits are one level down
      else if (/\.(png|jpe?g|webp)$/i.test(name)) try { pictures[path] = sizeOf(join(folder, path)); } catch { /* being written: as if missing */ }
    }
  };
  walk("");
  let config = null;
  try { config = readFileSync(join(folder, CONFIGS[kind]), "utf8"); } catch { /* the rules say so */ }
  return { config, pictures };
}

/** `{characters, backgrounds}`, each a list of `{id, own, config, pictures}`; `own`: the person's, not ours. */
export function scan(root) {
  const found = {};
  for (const kind of Object.keys(CONFIGS))
    found[kind] = [["builtin/", false], ["", true]].flatMap(([under, own]) => {
      const folder = join(root, under, kind);
      return list(folder).filter((id) => !id.startsWith(".") && isFolder(join(folder, id))).sort()
        .map((id) => ({ id, own, ...readPack(join(folder, id), kind) }));
    });
  return found;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(JSON.stringify(scan(process.argv[2])));
