// Copies the layout, its theme and its mod into Herdr. With --statusline it also makes
// Claude Code report to the sidebar. Safe to run again.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { withOldChoice } from "../mod/logic/choice.js";
import { catalog, pick } from "../mod/logic/packs.js";
import { DEFAULTS, readSettings } from "../mod/logic/settings.js";
import { readJson as parse } from "../mod/logic/text.js";
import { scan } from "../mod/scan.mjs";
import { CLAUDE_SETTINGS, CONFIG, CONTENT, HERDR, OURS, SETTINGS, TARGETS, ccPathFrom, isOurs, dressed, nodeFrom, nodePath, originalFrom, ourCommand, switchStatusline, toJson } from "./lib.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
// Herdr writes these into every mod folder itself.
const HERDRS_OWN = new Set(["gpui-kit.d.ts", "jsconfig.json"]);

const fail = (message) => { console.error(message); process.exit(1); };
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback);

function copyFolder(from, to) {
  cpSync(from, to, { recursive: true, filter: (path) => !HERDRS_OWN.has(basename(path)) });
  const wanted = new Set(readdirSync(from, { recursive: true }));
  for (const path of readdirSync(to, { recursive: true }))
    if (!wanted.has(path) && !HERDRS_OWN.has(basename(path))) rmSync(join(to, path), { recursive: true, force: true });
}

function copyFile(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  cpSync(from, to);
}

function writeText(path, text) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

/** What a file of someone else's says; undefined when it is not there or cannot be read. */
const parseFile = (path) => (existsSync(path) ? parse(readFileSync(path, "utf8")) : undefined);

/** Changes the person's settings, keeping whatever else is in there. False: they cannot be read, so they are left alone. */
function updateSettings(change) {
  const text = readFileSync(SETTINGS, "utf8");
  if (!readSettings(text)) return false;
  const given = parse(text), next = change(given);
  if (JSON.stringify(next) !== JSON.stringify(given)) writeText(SETTINGS, toJson(next)); // their own spacing stays otherwise
  return true;
}

/** The theme they named, if Herdr has it; else ours. */
function themeFor(name) {
  const theme = parseFile(`${HERDR}/themes/${name}.json`);
  if (theme) return { name, colors: theme.colors ?? {} };
  console.log(`找不到主題 ${name}，先用內建的。`);
  return themeFor("lili");
}

if (!existsSync(HERDR)) fail(`找不到 Herdr 的資料夾：${HERDR}`);

// Only `builtin` is ours; everything beside it is theirs once it is there.
copyFolder(join(ROOT, "content"), `${CONTENT}/builtin`);
for (const kind of ["characters", "backgrounds", "words"]) mkdirSync(`${CONTENT}/${kind}`, { recursive: true });
const config = readJson(CONFIG, {});
if (!existsSync(SETTINGS)) writeText(SETTINGS, toJson({ contextLimit: DEFAULTS.contextLimit, usageLimit: DEFAULTS.usageLimit }));
// Earlier versions kept the account's command with the status line.
if (config.accountCommand && updateSettings((given) => ({ accountCommand: config.accountCommand, ...given }))) delete config.accountCommand;
// So was the choice of character and background, with Herdr.
updateSettings((given) => withOldChoice(given, parseFile(`${HERDR}/settings.json`)?.layouts?.lili));
const readable = readSettings(readFileSync(SETTINGS, "utf8")), chosen = readable ?? DEFAULTS;
if (!readable) console.log(`${SETTINGS} 讀不懂，檔案沒有動；背景和主題維持現在的樣子。`);
// What the sidebar shows before, or without, a scan of its own.
const found = scan(CONTENT);
writeFileSync(`${CONTENT}/builtin/index.json`, JSON.stringify(Object.fromEntries(Object.entries(found).map(([kind, packs]) => [kind, packs.filter(({ own }) => !own)]))));
// The layout last: it names the other two.
copyFolder(join(ROOT, "mod"), TARGETS.mod);
copyFile(join(ROOT, "theme/lili.json"), TARGETS.theme);
const before = readable ? undefined : parseFile(TARGETS.layout);
const image = (before?.toast === "lili" && before.background?.image) || pick(catalog(found), chosen).room.image;
writeText(TARGETS.layout, toJson(dressed(readJson(join(ROOT, "layout/lili.json")), themeFor(before?.theme ?? chosen.theme), image)));
copyFolder(join(ROOT, "statusline"), `${OURS}/statusline`);

const settings = readJson(CLAUDE_SETTINGS, {});
const current = settings.statusLine?.command;
const ours = isOurs(current);
const original = ours ? originalFrom(config) : null;
if (ours) Object.assign(config, { originalStatusLine: original, statusLineCommand: current });
config.ccstatusline = ccPathFrom(current) ?? config.ccstatusline ?? ccPathFrom(original?.command);
const node = nodePath(process.execPath, realpathSync);
config.node = node;
const saveConfig = () => writeFileSync(CONFIG, toJson(config));
saveConfig();
console.log("版面、主題、面板都裝好了。切過去：herdr-app do layout.switch --name lili");
if (ours && !original) fail(`Claude Code 用的是我們的狀態列，但找不到原本的設定，之後沒辦法自動還原。請先把 ${CLAUDE_SETTINGS} 的 statusLine 改回 ccstatusline，再執行一次。`);

if (process.argv.includes("--statusline")) {
  if (ours) {
    console.log("Claude Code 狀態列本來就已經換好了。");
  } else {
    if (!ccPathFrom(current)) fail("沒有換 Claude Code 狀態列：現在用的不是 ccstatusline，換掉之後在 Herdr 以外就沒辦法照舊顯示。");
    const command = ourCommand(nodeFrom(current, node));
    const next = switchStatusline(settings, command);
    const backup = `${OURS}/backup/claude-settings-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    copyFile(CLAUDE_SETTINGS, backup);
    Object.assign(config, { originalStatusLine: next.original, statusLineCommand: command });
    saveConfig();
    writeFileSync(CLAUDE_SETTINGS, toJson(next.settings));
    console.log(`Claude Code 狀態列換好了。原本的設定備份在 ${backup}`);
  }
}
