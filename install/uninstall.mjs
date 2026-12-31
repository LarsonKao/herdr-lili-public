// Takes everything out again: back to Herdr's own layout, Claude Code's status line restored.
// Backups of Claude Code's settings stay.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { CLAUDE_SETTINGS, CONFIG, CONTENT, OURS, STATE, TARGETS, isOurs, originalFrom, restoreStatusline, toJson } from "./lib.mjs";

const herdr = (...args) => spawnSync("herdr-app", args, { encoding: "utf8" });
const readJson = (path, fallback) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : fallback);

// Claude Code first: its status line must never point at files that are gone.
const config = readJson(CONFIG, {});
const settings = readJson(CLAUDE_SETTINGS, {});
const current = settings.statusLine?.command;
if (isOurs(current)) {
  const original = originalFrom(config);
  if (!original) {
    console.error(`找不到原本的狀態列設定，先不移除。請先把 ${CLAUDE_SETTINGS} 的 statusLine 改回 ccstatusline，再執行一次。`);
    process.exit(1);
  }
  writeFileSync(CLAUDE_SETTINGS, toJson(restoreStatusline(settings, current, original)));
  console.log("Claude Code 狀態列恢復了。");
}

const status = herdr("status");
if (status.status === 0 && /"layout":\s*"lili"/.test(status.stdout)) {
  herdr("do", "layout.switch", "--name", "main");
  console.log("Herdr 切回 main 了。");
}

for (const path of [TARGETS.layout, TARGETS.theme, TARGETS.mod, `${CONTENT}/builtin`, `${OURS}/statusline`, CONFIG, STATE])
  rmSync(path, { recursive: true, force: true });
console.log(`安裝的檔案都刪掉了。你的設定和自己加的角色、背景留在 ${CONTENT}，不要的話可以自己刪。`);
