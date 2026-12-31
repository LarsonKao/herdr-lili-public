import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ccPathFrom, dressed, nodeFrom, nodePath, restoreStatusline, switchStatusline } from "../install/lib.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const S = { model: "x", statusLine: { type: "command", command: '"C:/n/node.exe" "C:/m/ccstatusline/dist/ccstatusline.js"', padding: 0 }, hooks: {} };

test("only the command changes, and it round-trips", () => {
  const { settings, original } = switchStatusline(S, "OURS");
  assert.deepEqual(settings, { ...S, statusLine: { ...S.statusLine, command: "OURS" } });
  assert.deepEqual(Object.keys(settings), Object.keys(S));
  assert.deepEqual(restoreStatusline(settings, "OURS", original), S);
});
test("switching twice keeps the first original", () => { const a = switchStatusline(S, "OURS"); assert.equal(switchStatusline(a.settings, "OURS").original, null); });
test("uninstall leaves someone else's status line alone", () => { const other = { statusLine: { command: "NEW" } }; assert.deepEqual(restoreStatusline(other, "OURS", S.statusLine), other); });
test("paths come from the current command", () => {
  assert.equal(ccPathFrom(S.statusLine.command), "C:/m/ccstatusline/dist/ccstatusline.js");
  assert.equal(ccPathFrom("node C:/m/ccstatusline.js --x"), "C:/m/ccstatusline.js");
  assert.equal(ccPathFrom("foo"), null); assert.equal(ccPathFrom(undefined), null);
});

test("the node path recorded is the one behind the links, or as given when that fails", () => {
  assert.equal(nodePath("C:/shell/node.exe", () => "C:/real/node.exe"), "C:/real/node.exe");
  assert.equal(nodePath("C:/shell/node.exe", () => { throw new Error("gone"); }), "C:/shell/node.exe");
});
test("the status line's node is kept only while it is there", () => {
  const here = process.execPath;
  assert.equal(nodeFrom(`"${here}" x.js`, "F"), here);
  for (const command of [S.statusLine.command, "foo", "node x.js", undefined]) assert.equal(nodeFrom(command, "F"), "F", command);
});

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const nodes = (node) => [node, ...(node.children ?? []).flatMap(nodes)];
test("layout keeps the ids the tab bar needs and has one background", () => {
  const all = nodes(read(join(ROOT, "layout/lili.json")));
  const ids = all.map((n) => n.id);
  for (const id of ["sidebar", "tabs", "main", "panel", "panel-body", "files", "changes"]) assert.ok(ids.includes(id), id);
  assert.deepEqual(all.filter((n) => n.background).map((n) => n.id), ["root", "panel"]);
  assert.equal(all.find((n) => n.id === "panel").hidden, true);
  assert.equal(all[0].toast, "lili");
});
test("the theme has every color as a code", () => {
  const theme = read(join(ROOT, "theme/lili.json"));
  assert.equal(theme.ansi.length, 16);
  for (const c of [theme.background, theme.foreground, theme.selection, theme.cursor, ...theme.ansi, ...Object.values(theme.colors)]) assert.match(c, /^#[0-9a-f]{6}([0-9a-f]{2})?$/);
});

const homes = [];
after(() => { for (const home of homes) rmSync(home, { recursive: true, force: true }); });

// A home of its own, and no herdr-app on the PATH, so nothing real is touched.
function sandbox(settings = S) {
  const home = mkdtempSync(join(tmpdir(), "herdr-ui-home-")), herdr = join(home, "herdr");
  homes.push(home);
  mkdirSync(join(home, ".claude")); mkdirSync(herdr);
  const file = join(home, ".claude/settings.json");
  writeFileSync(file, JSON.stringify(settings, null, 2) + "\n");
  const run = (script, ...args) => spawnSync(process.execPath, [join(ROOT, "install", script), ...args],
    { encoding: "utf8", env: { SystemRoot: process.env.SystemRoot, USERPROFILE: home, HOME: home, HERDR_APP_HOME: herdr, PATH: "" } });
  return { home, herdr, file, run };
}
test("installing leaves Claude Code alone until asked", () => {
  const { home, herdr, file, run } = sandbox();
  const before = readFileSync(file, "utf8");
  const moved = join(herdr, "mods/lili/art/need-1.png"); // where an earlier version kept her pictures
  mkdirSync(join(herdr, "mods/lili/art"), { recursive: true }); writeFileSync(moved, "");
  const r = run("install.mjs");
  assert.equal(r.status, 0, r.stderr);
  for (const f of ["layouts/lili.json", "themes/lili.json", "mods/lili/main.js", "mods/lili/logic/tree.js", "mods/lili/scan.mjs", "lili/builtin/backgrounds/wall/room.png", "lili/builtin/backgrounds/cafe/cafe.png", "lili/builtin/characters/xingyao/dress/need-1.png", "lili/builtin/index.json"]) assert.ok(existsSync(join(herdr, f)), f);
  assert.equal(existsSync(moved), false);
  assert.equal(existsSync(join(herdr, "mods/lili/gpui-kit.d.ts")), false);
  assert.ok(existsSync(join(home, ".config/herdr-ui/statusline/main.mjs")));
  assert.equal(readFileSync(file, "utf8"), before);
});
test("the recorded node outlives the terminal that installed it", () => {
  const { home, run } = sandbox();
  assert.equal(run("install.mjs").status, 0);
  assert.equal(read(join(home, ".config/herdr-ui/config.json")).node, realpathSync(process.execPath));
});
test("settings are made once and then theirs", () => {
  const { herdr, run } = sandbox(), file = join(herdr, "lili/settings.json");
  assert.equal(run("install.mjs").status, 0);
  assert.deepEqual(read(file), { contextLimit: 50, usageLimit: 90 });
  writeFileSync(file, '{ "contextLimit": 70, "mine": 1 }');
  assert.equal(run("install.mjs").status, 0);
  assert.equal(readFileSync(file, "utf8"), '{ "contextLimit": 70, "mine": 1 }');
  assert.equal(run("uninstall.mjs").status, 0);
  assert.ok(existsSync(file));
});
test("what the person put beside ours stays; ours is replaced, and goes on uninstall", () => {
  const { herdr, run } = sandbox(), at = (path) => join(herdr, "lili", path);
  assert.equal(run("install.mjs").status, 0);
  mkdirSync(at("characters/zed"), { recursive: true }); writeFileSync(at("characters/zed/character.json"), "{}");
  writeFileSync(at("builtin/characters/lili/character.json"), "changed"); writeFileSync(at("builtin/stray.txt"), "");
  assert.equal(run("install.mjs").status, 0);
  assert.equal(readFileSync(at("characters/zed/character.json"), "utf8"), "{}");
  assert.equal(read(at("builtin/characters/lili/character.json")).name, "梨梨"); assert.equal(existsSync(at("builtin/stray.txt")), false);
  assert.deepEqual(read(at("builtin/index.json")).characters.map(({ id }) => id), ["lili", "xingyao"]);
  const r = run("uninstall.mjs");
  assert.equal(r.status, 0); assert.match(r.stdout, /留在 .*lili/);
  assert.equal(existsSync(at("builtin")), false); assert.ok(existsSync(at("characters/zed/character.json"))); assert.ok(existsSync(at("settings.json")));
});
test("the theme they named goes into the layout, with stand-ins for what it lacks", () => {
  const { herdr, run } = sandbox(), layout = () => read(join(herdr, "layouts/lili.json"));
  const set = (given) => writeFileSync(join(herdr, "lili/settings.json"), JSON.stringify(given));
  assert.equal(run("install.mjs").status, 0);
  assert.equal(layout().theme, "lili"); assert.equal(layout().divider.color, "hairline");
  writeFileSync(join(herdr, "themes/mine.json"), '{"colors":{}}'); set({ theme: "mine" });
  assert.equal(run("install.mjs").status, 0);
  assert.equal(layout().theme, "mine"); assert.equal(layout().divider.color, "border"); assert.doesNotMatch(JSON.stringify(layout()), /hairline|focusline/);
  set({ theme: "gone" });
  assert.match(run("install.mjs").stdout, /gone/); assert.equal(layout().theme, "lili");
});
test("the account's command moves to their settings, and nobody else's is made up", () => {
  const { home, herdr, run } = sandbox(), settings = () => read(join(herdr, "lili/settings.json")), config = join(home, ".config/herdr-ui/config.json");
  assert.equal(run("install.mjs").status, 0);
  assert.equal(settings().accountCommand, undefined);
  writeFileSync(config, JSON.stringify({ accountCommand: ["who"] }));
  assert.equal(run("install.mjs").status, 0);
  assert.deepEqual(settings(), { accountCommand: ["who"], contextLimit: 50, usageLimit: 90 }); assert.equal(read(config).accountCommand, undefined);
});
test("settings that cannot be read are left alone", () => {
  const { home, herdr, run } = sandbox(), file = join(herdr, "lili/settings.json"), config = join(home, ".config/herdr-ui/config.json");
  assert.equal(run("install.mjs").status, 0);
  writeFileSync(file, "{ oops"); writeFileSync(config, JSON.stringify({ accountCommand: ["who"] }));
  const r = run("install.mjs");
  assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /讀不懂/);
  assert.equal(readFileSync(file, "utf8"), "{ oops"); assert.deepEqual(read(config).accountCommand, ["who"]);
});
test("the first time, what was chosen in Herdr comes along; later their own choice counts", () => {
  const { herdr, run } = sandbox(), settings = join(herdr, "lili/settings.json"), image = () => read(join(herdr, "layouts/lili.json")).background.image;
  writeFileSync(join(herdr, "settings.json"), JSON.stringify({ zoom: 1, layouts: { lili: { character: "xingyao_knit", background: "cafe" } } }));
  assert.equal(run("install.mjs").status, 0);
  const { character, outfits, background } = read(settings);
  assert.deepEqual([character, outfits, background], ["xingyao", { xingyao: "knit" }, "cafe"]); assert.match(image(), /cafe\.png$/);
  writeFileSync(settings, JSON.stringify({ character: "lili", outfits: { lili: "dress" }, background: "wall" }));
  assert.equal(run("install.mjs").status, 0);
  assert.equal(read(settings).character, "lili"); assert.match(image(), /room\.png$/);
});
test("nothing chosen anywhere, or Herdr's settings broken: as before", () => {
  const { herdr, run } = sandbox();
  writeFileSync(join(herdr, "settings.json"), "{");
  assert.equal(run("install.mjs").status, 0);
  assert.equal(read(join(herdr, "lili/settings.json")).character, undefined); assert.match(read(join(herdr, "layouts/lili.json")).background.image, /room\.png$/);
});
test("a background of their own is put back on reinstall, and settings that cannot be read do not change it", () => {
  const { herdr, run } = sandbox(), at = (path) => join(herdr, "lili", path), image = () => read(join(herdr, "layouts/lili.json")).background.image;
  mkdirSync(at("backgrounds/海邊"), { recursive: true });
  writeFileSync(at("backgrounds/海邊/background.json"), JSON.stringify({ name: "海邊", image: "a.jpg" })); writeFileSync(at("backgrounds/海邊/a.jpg"), "");
  writeFileSync(at("settings.json"), JSON.stringify({ background: "海邊" }));
  assert.equal(run("install.mjs").status, 0);
  assert.equal(image(), "lili/backgrounds/海邊/a.jpg");
  writeFileSync(at("settings.json"), "{ oops");
  assert.equal(run("install.mjs").status, 0);
  assert.equal(image(), "lili/backgrounds/海邊/a.jpg");
});
test("the status line is switched with a backup, and uninstall puts it back", () => {
  const { home, herdr, file, run } = sandbox();
  const before = readFileSync(file, "utf8");
  for (let i = 0; i < 2; i++) assert.equal(run("install.mjs", "--statusline").status, 0);
  const { command } = read(file).statusLine;
  assert.ok(command.startsWith(`"${realpathSync(process.execPath)}" "`), command); // C:/n/node.exe is not there
  assert.match(command, /herdr-ui\/statusline\/main\.mjs"$/);
  const config = read(join(home, ".config/herdr-ui/config.json"));
  assert.equal(config.ccstatusline, "C:/m/ccstatusline/dist/ccstatusline.js");
  assert.deepEqual(config.originalStatusLine, S.statusLine);
  assert.ok(existsSync(config.node), "the card runs a script with it");
  const backups = readdirSync(join(home, ".config/herdr-ui/backup"));
  assert.equal(backups.length, 1);
  assert.equal(readFileSync(join(home, ".config/herdr-ui/backup", backups[0]), "utf8"), before);

  const r = run("uninstall.mjs");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(file, "utf8"), before);
  for (const f of ["layouts/lili.json", "themes/lili.json", "mods/lili"]) assert.equal(existsSync(join(herdr, f)), false, f);
  assert.equal(existsSync(join(home, ".config/herdr-ui/statusline")), false);
  assert.equal(run("uninstall.mjs").status, 0);
});
// Claude Code must never be left with a command whose file is gone.
const CONFIG = (home) => join(home, ".config/herdr-ui/config.json");
function switched() {
  const box = sandbox();
  assert.equal(box.run("install.mjs", "--statusline").status, 0);
  return box;
}
test("uninstall knows our status line after its node path was changed", () => {
  const { home, file, run } = switched();
  const settings = read(file);
  settings.statusLine.command = settings.statusLine.command.replace(/^"[^"]*"/, '"D:/new/node.exe"');
  assert.match(settings.statusLine.command, /^"D:\/new/);
  writeFileSync(file, JSON.stringify(settings));
  assert.equal(run("uninstall.mjs").status, 0);
  assert.deepEqual(read(file).statusLine, S.statusLine);
  assert.equal(existsSync(join(home, ".config/herdr-ui/statusline")), false);
});
test("a lost config is recovered from the backup, by either program", () => {
  for (const reinstall of [true, false]) {
    const { home, file, run } = switched();
    rmSync(CONFIG(home));
    if (reinstall) {
      assert.equal(run("install.mjs").status, 0);
      assert.equal(read(CONFIG(home)).ccstatusline, "C:/m/ccstatusline/dist/ccstatusline.js");
      assert.deepEqual(read(CONFIG(home)).originalStatusLine, S.statusLine);
    }
    assert.equal(run("uninstall.mjs").status, 0);
    assert.deepEqual(read(file).statusLine, S.statusLine);
  }
});
test("with nothing to go back to, uninstall stops before deleting", () => {
  const { home, file, run } = switched();
  rmSync(CONFIG(home)); rmSync(join(home, ".config/herdr-ui/backup"), { recursive: true });
  const before = readFileSync(file, "utf8");
  const again = run("install.mjs", "--statusline");
  assert.equal(again.status, 1); assert.match(again.stderr, /原本/);
  assert.equal(run("uninstall.mjs").status, 1);
  assert.equal(readFileSync(file, "utf8"), before);
  assert.ok(existsSync(join(home, ".config/herdr-ui/statusline/main.mjs")));
});
test("an unknown status line is not taken over", () => {
  const { file, run } = sandbox({ statusLine: { type: "command", command: "my-own" } });
  const r = run("install.mjs", "--statusline");
  assert.equal(r.status, 1); assert.match(r.stderr, /ccstatusline/);
  assert.equal(read(file).statusLine.command, "my-own");
});
