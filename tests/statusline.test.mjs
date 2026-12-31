import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { toRecord } from "../statusline/record.mjs";

const MAIN = fileURLToPath(new URL("../statusline/main.mjs", import.meta.url));
const root = mkdtempSync(join(tmpdir(), "herdr-ui-"));
after(() => rmSync(root, { recursive: true, force: true }));
const STATE = join(root, "state");
const CONFIG = join(root, "config.json");
const FAKE = join(root, "ccstatusline.js");

writeFileSync(FAKE, 'let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => process.stdout.write("CC:" + s));');
writeFileSync(CONFIG, JSON.stringify({ ccstatusline: FAKE }));

const INPUT = { session_id: "s1", cwd: "D:\\", transcript_path: "x.jsonl", model: { display_name: "Opus 5.6" },
  effort: { level: "high" }, cost: { total_cost_usd: 3.71 }, context_window: { used_percentage: 40 },
  rate_limits: { five_hour: { used_percentage: 58, resets_at: 1798617600 }, seven_day: { used_percentage: 22, resets_at: 1798909200 } } };

function run(env, input) {
  const all = { ...process.env, HERDR_UI_STATE: STATE, HERDR_UI_CONFIG: CONFIG, ...env };
  for (const k of Object.keys(all)) if (all[k] === undefined) delete all[k];
  return spawnSync(process.execPath, [MAIN], { input, env: all, encoding: "utf8" });
}
const read = (t) => JSON.parse(readFileSync(join(STATE, `${t}.json`), "utf8"));

test("in Herdr: writes the record and prints nothing", () => {
  const r = run({ HC_TERMINAL_ID: "t52" }, JSON.stringify(INPUT));
  assert.equal(r.stdout, ""); assert.equal(r.status, 0);
  const { at, ...rec } = read("t52");
  assert.ok(Math.abs(Date.now() - at) < 10000);
  assert.deepEqual(rec, { v: 1, terminal: "t52", context: 40, model: "Opus 5.6", effort: "high", cost: 3.71, transcript: "x.jsonl",
    fiveHour: { used: 58, resetsAt: 1798617600000, at: 0 }, week: { used: 22, resetsAt: 1798909200000, at: 0 } });
  assert.deepEqual(readdirSync(STATE).filter((f) => f.includes("tmp")), []);
});

test("a limit keeps the time its number last changed", () => {
  const used = (n) => ({ ...INPUT, rate_limits: { ...INPUT.rate_limits, five_hour: { used_percentage: n, resets_at: 1798617600 } } });
  const empty = toRecord({}, "t1", 50, null), first = toRecord(used(58), "t1", 100, empty), again = toRecord(used(58), "t1", 200, first), more = toRecord(used(59), "t1", 300, again);
  assert.deepEqual([again.at, again.fiveHour.at, again.week.at], [200, 100, 100]);
  assert.deepEqual([more.fiveHour.at, more.week.at], [300, 100]);
  assert.equal(toRecord(used(58), "t1", 100, null).fiveHour.at, 0, "nobody knows how old the first one is");
  const old = { ...first, fiveHour: { used: 58, resetsAt: 1798617600000 } };
  assert.equal(toRecord(used(58), "t1", 400, old).fiveHour.at, 0, "written before the time was kept");
});
test("an idle agent repeating itself does not look new", () => {
  run({ HC_TERMINAL_ID: "t20" }, JSON.stringify(INPUT));
  const before = read("t20");
  run({ HC_TERMINAL_ID: "t20" }, JSON.stringify(INPUT));
  assert.ok(read("t20").at > before.at); assert.equal(read("t20").fiveHour.at, before.fiveHour.at);
});

test("two agents in one folder keep separate records", () => {
  run({ HC_TERMINAL_ID: "t1" }, JSON.stringify(INPUT));
  run({ HC_TERMINAL_ID: "t2" }, JSON.stringify({ ...INPUT, context_window: { used_percentage: 68 } }));
  assert.equal(read("t1").context, 40); assert.equal(read("t2").context, 68);
});

test("a new session has null fields, not zeros", () => {
  run({ HC_TERMINAL_ID: "t3" }, JSON.stringify({ session_id: "s", context_window: { used_percentage: null } }));
  const r = read("t3");
  for (const k of ["context", "model", "effort", "cost", "transcript", "fiveHour", "week"]) assert.equal(r[k], null, k);
});

test("outside Herdr: ccstatusline gets the input untouched", () => {
  const text = JSON.stringify(INPUT);
  assert.equal(run({ HC_TERMINAL_ID: undefined }, text).stdout, "CC:" + text);
});

test("broken input in Herdr falls back to ccstatusline", () =>
  assert.equal(run({ HC_TERMINAL_ID: "t4" }, "{oops").stdout, "CC:{oops"));

test("unwritable state folder falls back to ccstatusline", () => {
  const file = join(root, "not-a-folder");
  writeFileSync(file, "x");
  assert.match(run({ HC_TERMINAL_ID: "t5", HERDR_UI_STATE: file }, JSON.stringify(INPUT)).stdout, /^CC:/);
});

test("missing ccstatusline stays silent", () => {
  const config = join(root, "missing.json");
  writeFileSync(config, JSON.stringify({ ccstatusline: join(root, "gone.js") }));
  for (const [env, input] of [[{ HC_TERMINAL_ID: undefined }, "{}"], [{ HC_TERMINAL_ID: "t6" }, "{oops"]]) {
    const r = run({ ...env, HERDR_UI_CONFIG: config }, input);
    assert.equal(r.stdout, ""); assert.equal(r.stderr, ""); assert.equal(r.status, 0);
  }
});

test("records older than 7 days are removed", () => {
  const old = join(STATE, "t9.json"), days = (n) => new Date(Date.now() - n * 86400000);
  writeFileSync(old, "{}"); utimesSync(old, days(8), days(8));
  const stamp = join(STATE, ".cleaned");
  writeFileSync(stamp, ""); utimesSync(stamp, days(2), days(2));
  run({ HC_TERMINAL_ID: "t10" }, JSON.stringify(INPUT));
  assert.equal(existsSync(old), false);
  assert.equal(existsSync(join(STATE, "t1.json")), true);
});
