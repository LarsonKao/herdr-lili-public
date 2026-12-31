import { test } from "node:test";
import assert from "node:assert/strict";
import { activity, buildRows, rowHeight, worst } from "../mod/logic/tree.js";

const CLAUDE = { key: "claude", name: "Claude Code", icon: "icons/claude.svg", tint: false, agent: true, shell: false };
const SHELL = { key: "shell", name: "PowerShell", icon: "icons/shell.svg", tint: true, agent: false, shell: true };

// world({ s1: [{ tab, panes: [{ t, title, status, pinned, app, focused }] }] }) in Herdr's own shapes.
function world(layout, extra = {}) {
  const spaces = [], panes = [], agents = [], terminals = [];
  let first = true;
  for (const [id, tabs] of Object.entries(layout)) {
    spaces.push({ id, name: id, machine: null, active: first, folder: "D:\\made", status: null,
      tabs: tabs.map((tab, i) => ({ id: `${id}/${i}`, name: tab.tab, active: i === 0 })) });
    first = false;
    tabs.forEach((tab, i) => tab.panes.forEach((p) => {
      const base = { pane: `p-${p.t ?? p.mod}`, tab: `${id}/${i}`, title: p.title ?? "", focused: Boolean(p.focused) };
      if (p.mod) { panes.push({ ...base, terminal: null, mod: p.mod }); return; }
      const program = p.status ? CLAUDE : SHELL;
      panes.push({ ...base, terminal: p.t, program, cwd: "D:\\here", branch: "main", status: p.status ?? null });
      terminals.push({ address: p.t, state: "live", parent: null, program, labels: {} });
      if (p.status) agents.push({ address: p.t, pane: base.pane, space: id, tab: base.tab, status: p.status, app: p.app ?? "claude-code", pinned: Boolean(p.pinned), program });
    }));
  }
  return { spaces, panes, agents, terminals: [...terminals, ...(extra.terminals ?? [])],
    records: extra.records ?? new Map(), collapsed: extra.collapsed ?? new Set() };
}
const tabs = (rows) => rows.filter((r) => r.kind === "tab");
const one = (pane) => ({ tab: pane.t, panes: [pane] });

test("same tab names are told apart by their titles", () => {
  const rows = buildRows(world({ s1: [
    { tab: "dashboard", panes: [{ t: "t1", status: "idle", title: "✳ TASK-361 工單" }] },
    { tab: "dashboard", panes: [{ t: "t2", status: "idle", title: "專案 dashboard 的職責" }] }] }));
  assert.deepEqual(tabs(rows).map((r) => [r.name, r.title]),
    [["dashboard", "TASK-361 工單"], ["dashboard", "專案 dashboard 的職責"]]);
});
test("titles are cleaned or replaced by the program name", () => {
  const titleOf = (title) => tabs(buildRows(world({ s1: [one({ t: "t4", status: "idle", title })] })))[0].title;
  for (const [raw, want] of [["✳ 修登入", "修登入"], ["", "Claude Code"], ["t4", "Claude Code"], ["✳ Claude Code", "Claude Code"], ["[WIP] x", "[WIP] x"], ["~/src", "~/src"]])
    assert.equal(titleOf(raw), want);
});
test("a plain terminal is listed without status or context", () => {
  const records = new Map([["t1", { context: 40 }]]);
  const [r] = tabs(buildRows(world({ s1: [one({ t: "t1" })] }, { records })));
  assert.equal(r.status, null); assert.equal(r.context, null); assert.equal(r.record, null);
  assert.equal(r.title, "PowerShell");
});
test("a Claude agent carries its record, another agent in that terminal does not", () => {
  const records = new Map([["t1", { context: 40, cost: 1 }], ["t2", { context: 90, cost: 2 }]]);
  const rows = tabs(buildRows(world({ s1: [one({ t: "t1", status: "idle" }), one({ t: "t2", status: "idle", app: "codex" })] }, { records })));
  assert.deepEqual(rows.map((r) => [r.context, r.record?.cost ?? null]), [[40, 1], [null, null]]);
});
test("two panes in one tab give two rows, only the focused one active", () => {
  const rows = tabs(buildRows(world({ s1: [{ tab: "both", panes: [{ t: "t1" }, { t: "t2", focused: true }] }] })));
  assert.deepEqual(rows.map((r) => r.active), [false, true]);
});
test("a mod pane is listed by its mod's name", () => {
  const [r] = tabs(buildRows(world({ s1: [{ tab: "notes", panes: [{ mod: "files" }] }] })));
  assert.deepEqual([r.name, r.title, r.terminal, r.status], ["notes", "files", null, null]);
});
test("pinned rows lead only inside their own space", () => {
  const rows = buildRows(world({
    s1: [one({ t: "a", status: "idle" }), one({ t: "b", status: "idle" }), one({ t: "c", status: "idle", pinned: true })],
    s2: [one({ t: "x", status: "idle" })] }));
  assert.deepEqual(tabs(rows).map((r) => `${r.space}:${r.terminal}`), ["s1:c", "s1:a", "s1:b", "s2:x"]);
});
test("a collapsed space hides its rows and shows the most urgent status", () => {
  const layout = { s1: [one({ t: "a", status: "working" }), one({ t: "b", status: "blocked" }), one({ t: "c", status: "done" })] };
  const rows = buildRows(world(layout, { collapsed: new Set(["s1"]) }));
  assert.equal(rows.length, 1); assert.equal(rows[0].status, "blocked"); assert.equal(rows[0].collapsed, true);
  assert.equal(buildRows(world(layout))[0].status, null);
});
const helper = (address, parent, status = "working") => ({ address, parent, status, state: "live", name: address, program: CLAUDE });
test("helpers without a pane sit under their parent, nested", () => {
  const rows = buildRows(world({ s1: [one({ t: "t1", status: "working" })] },
    { terminals: [helper("h1", "t1"), helper("h2", "h1"), { ...helper("h3", "t1"), state: "exited" }] }));
  assert.deepEqual(rows.map((r) => [r.kind, r.depth]), [["space", undefined], ["tab", undefined], ["helper", 1], ["helper", 2]]);
  assert.deepEqual([rows[3].parent, rows[3].space], ["h1", "s1"]);
});
test("a waiting helper shows on a collapsed space", () => {
  const rows = buildRows(world({ s1: [one({ t: "t1", status: "working" })] },
    { terminals: [helper("h1", "t1", "blocked")], collapsed: new Set(["s1"]) }));
  assert.equal(rows[0].status, "blocked");
});
test("a space's folder is where its first terminal is now", () =>
  assert.equal(buildRows(world({ s1: [one({ t: "t1" })] }))[0].cwd, "D:\\here"));
test("background shells", () => {
  assert.equal(activity({ report: { msg: "1 shell still running" } }).shells, 1);
  assert.equal(activity({ records: { a: { state: "working" }, b: { state: "done" } } }).shells, 1);
  assert.equal(activity({}).shells, 0);
  assert.deepEqual(activity({ status: { msg: "Reading" } }), { text: "Reading", shells: 0, jobs: [] });
  assert.deepEqual(activity(undefined), { text: null, shells: 0, jobs: [] });
});
test("background shells by name, and not told twice", () => {
  const records = { a: { state: "working", title: "Dev server" }, b: { state: "done", title: "Old" }, c: { state: "working" } };
  assert.deepEqual(activity({ report: { msg: "2 shells still running" }, records }), { text: null, shells: 2, jobs: ["Dev server", "c"] });
  assert.equal(activity({ report: { msg: "Editing x.js" }, records }).text, "Editing x.js");
});
test("a row knows since when its status holds", () => {
  const w = world({ s1: [one({ t: "t1", status: "idle" }), one({ t: "t2" })] });
  w.agents[0].since = 5;
  assert.deepEqual(tabs(buildRows(w)).map((r) => r.since), [5, null]);
});
test("urgency and heights", () => {
  assert.equal(worst(["idle", "working", "done"]), "done"); assert.equal(worst([null]), null);
  assert.deepEqual(["space", "tab", "helper"].map((kind) => rowHeight({ kind })), [26, 42, 26]);
});
