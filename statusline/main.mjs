// Claude Code's status line command. In Herdr it stores the numbers for the sidebar and
// prints nothing; anywhere else, or when anything fails, ccstatusline shows as before.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { toRecord } from "./record.mjs";

const DAY = 24 * 60 * 60 * 1000;
const STATE = process.env.HERDR_UI_STATE || join(homedir(), ".local/state/herdr-ui/terminals");
const CONFIG = process.env.HERDR_UI_CONFIG || join(homedir(), ".config/herdr-ui/config.json");

function ccstatusline() {
  try {
    const path = JSON.parse(readFileSync(CONFIG, "utf8")).ccstatusline;
    return typeof path === "string" && existsSync(path) ? path : null;
  } catch {
    return null;
  }
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks);
}

function readRecord(terminal) {
  try {
    return JSON.parse(readFileSync(join(STATE, `${terminal}.json`), "utf8"));
  } catch {
    return null;
  }
}

function writeRecord(record) {
  mkdirSync(STATE, { recursive: true });
  const target = join(STATE, `${record.terminal}.json`);
  const temporary = join(STATE, `.${record.terminal}.${process.pid}.tmp`);
  try {
    writeFileSync(temporary, JSON.stringify(record));
    try {
      renameSync(temporary, target);
    } catch {
      renameSync(temporary, target); // Windows refuses while a reader has the file open
    }
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

function age(path) {
  try {
    return Date.now() - statSync(path).mtimeMs;
  } catch {
    return Infinity;
  }
}

function clean() {
  const stamp = join(STATE, ".cleaned");
  if (age(stamp) < DAY) return;
  for (const name of readdirSync(STATE))
    if (/^t.*\.json$/.test(name) && age(join(STATE, name)) > 7 * DAY) rmSync(join(STATE, name), { force: true });
  writeFileSync(stamp, "");
}

const terminal = process.env.HC_TERMINAL_ID ?? "";
if (/^t[0-9a-z]+$/i.test(terminal)) {
  let input = Buffer.alloc(0);
  try {
    input = await readStdin();
    writeRecord(toRecord(JSON.parse(input.toString("utf8")), terminal, Date.now(), readRecord(terminal)));
    try {
      clean();
    } catch {
      // Old records can wait for the next run.
    }
  } catch {
    const path = ccstatusline();
    if (path) process.stdout.write(spawnSync(process.execPath, [path], { input }).stdout ?? "");
  }
} else {
  // ccstatusline reads stdin itself, so it must still be untouched here.
  const path = ccstatusline();
  try {
    if (path) await import(pathToFileURL(path));
  } catch {
    // A broken ccstatusline leaves the line empty, as it would on its own.
  }
}
