import { after, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { lastTalk } from "../statusline/talk.mjs";

const root = mkdtempSync(join(tmpdir(), "herdr-ui-"));
after(() => rmSync(root, { recursive: true, force: true }));

const said = (content, more) => ({ type: "user", origin: { kind: "human" }, message: { content }, ...more });
const cut = (prompt, kind = "human") => ({ type: "attachment", attachment: { type: "queued_command", prompt, origin: { kind } } });
const reply = (text, more) => ({ type: "assistant", message: { content: [{ type: "text", text }] }, ...more });
const tool = { type: "assistant", message: { content: [{ type: "tool_use", name: "Bash" }] } };
const result = { type: "user", message: { content: [{ type: "tool_result", content: "x" }] } };
const whole = (...entries) => lastTalk(entries.map((e) => JSON.stringify(e)));
const short = ({ said, replied }) => ({ said, replied });
const talk = (...entries) => short(whole(...entries));

test("the last thing a person said and the last thing the agent said", () =>
  assert.deepEqual(talk(said("第一句"), reply("好"), said("第二句"), reply("改好了"), tool, result), { said: "第二句", replied: "改好了" }));
test("a message slipped in while it works counts, also with a picture", () => {
  assert.equal(talk(said("a"), cut("插話")).said, "插話");
  assert.equal(talk(said("a"), cut([{ type: "text", text: "[Image #3] 看這個" }, { type: "image" }])).said, "看這個");
});
test("what a person did not say is passed over", () => {
  assert.equal(talk(said("我說的"), cut("<task-notification>", "task-notification"), said("skill text", { isMeta: true }),
    said("<hc from=\"t2\">派工</hc>"), said("子任務", { isSidechain: true }), { type: "user", origin: { kind: "peer" }, message: { content: "peer" } }).said, "我說的");
  assert.equal(talk(reply("主線"), reply("子任務", { isSidechain: true })).replied, "主線");
});
test("text is plain, on one line and short", () => {
  assert.equal(talk(reply("## 標題\n\n- **粗體** 和 `code`\n- [連結](http://x)")).replied, "標題 粗體 和 code 連結");
  const long = talk(said("字".repeat(500))).said;
  assert.ok(long.length <= 141 && long.endsWith("…"));
});
test("the whole text is there to copy", () => {
  const text = "## 標題\n\n" + "字".repeat(500);
  assert.deepEqual(whole(said("[Image #1] 問"), reply(text)).full, { said: "[Image #1] 問", replied: text });
  assert.deepEqual(whole().full, { said: null, replied: null });
});
test("nothing said yet, or broken lines", () => {
  assert.deepEqual(talk(), { said: null, replied: null });
  assert.deepEqual(short(lastTalk(["{oops", "", JSON.stringify(said("還在"))])), { said: "還在", replied: null });
});
const LAST = fileURLToPath(new URL("../statusline/last.mjs", import.meta.url));
const run = (path) => spawnSync(process.execPath, [LAST, path], { encoding: "utf8" });
test("a long transcript is read from its end, as far back as needed", () => {
  const path = join(root, "long.jsonl"), filler = JSON.stringify({ type: "user", message: { content: [{ type: "tool_result", content: "字".repeat(300000) }] } });
  writeFileSync(path, [JSON.stringify(said("很久以前")), filler, filler, JSON.stringify(reply("剛剛")), ""].join("\n"));
  assert.deepEqual(short(JSON.parse(run(path).stdout)), { said: "很久以前", replied: "剛剛" });
});
test("a missing transcript is quietly empty", () => {
  const r = run(join(root, "gone.jsonl"));
  assert.deepEqual([short(JSON.parse(r.stdout)), r.status, r.stderr], [{ said: null, replied: null }, 0, ""]);
});
