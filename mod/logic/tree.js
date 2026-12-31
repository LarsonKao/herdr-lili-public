import { contextOf, recordOf } from "./records.js";

const URGENCY = { blocked: 4, done: 3, working: 2, idle: 1 };

export function worst(statuses) {
  let top = null;
  for (const status of statuses) if ((URGENCY[status] ?? 0) > (URGENCY[top] ?? 0)) top = status;
  return top;
}

export const rowHeight = (row) => (row.kind === "tab" ? 42 : 26);

/** What an agent says it is doing, and the background shells it left running: how many, and their names. */
export function activity(terminal) {
  const text = terminal?.report?.msg ?? terminal?.status?.msg ?? null;
  const records = terminal?.report?.records ?? terminal?.records;
  const waiting = /^(\d+) shells? still running$/.exec(text ?? "");
  const jobs = Object.entries(records ?? {}).filter(([, record]) => record?.state === "working").map(([id, record]) => record.title || id);
  return { text: waiting ? null : text, shells: records ? jobs.length : Number(waiting?.[1] ?? 0), jobs };
}

// Agents put a status sign in front of the title; the row has its own.
function cleanTitle(title, terminal, program) {
  const clean = (title ?? "").replace(/^[^\p{L}\p{N}\p{Ps}\p{Pi}~\/]+/u, "").trim();
  return clean === "" || clean === terminal ? program.name : clean;
}

// The core has more words than an agent does; a helper nobody watches is never "done".
const helperStatus = (status) => ({ error: "blocked", done: "idle" })[status] ?? (status in URGENCY ? status : null);

export function buildRows({ spaces, panes, agents, terminals, records, collapsed }) {
  const agentAt = new Map(agents.map((a) => [a.address, a]));
  const terminalAt = new Map(terminals.map((t) => [t.address, t]));
  const withPane = new Set(panes.map((p) => p.terminal).filter(Boolean));
  const children = new Map();
  for (const t of terminals) {
    if (!t.parent || t.state !== "live" || withPane.has(t.address)) continue;
    children.set(t.parent, [...(children.get(t.parent) ?? []), t]);
  }

  const helpersOf = (parent, space, depth = 1, seen = new Set([parent])) =>
    (children.get(parent) ?? []).filter((t) => !seen.has(t.address)).flatMap((t) => {
      seen.add(t.address);
      const program = t.program ?? { name: t.address, icon: null };
      return [
        { kind: "helper", space, terminal: t.address, parent, name: t.name || t.template || program.name,
          program, status: helperStatus(t.status), depth },
        ...helpersOf(t.address, space, depth + 1, seen),
      ];
    });

  const tabRow = (space, tab, pane, alone) => {
    const agent = agentAt.get(pane.terminal) ?? null;
    const terminal = terminalAt.get(pane.terminal) ?? null;
    const record = records.get(pane.terminal) ?? null;
    const program = pane.program ?? { name: pane.mod ?? pane.title, icon: null };
    const doing = activity(terminal);
    return {
      kind: "tab", space: space.id, tab: tab.id, pane: pane.pane, terminal: pane.terminal, name: tab.name,
      title: pane.terminal ? cleanTitle(pane.title, pane.terminal, program) : program.name,
      program, status: agent?.status ?? null,
      pinned: agent?.pinned ?? Boolean(terminal?.labels?.["herdr.pinned"]),
      active: space.active && tab.active && (alone || pane.focused),
      context: contextOf(agent, record), shells: doing.shells, jobs: doing.jobs, activity: doing.text, since: agent?.since ?? null, record: recordOf(agent, record),
    };
  };

  return spaces.flatMap((space) => {
    const groups = space.tabs.flatMap((tab) => {
      const own = panes.filter((p) => p.tab === tab.id);
      return own.map((pane) => {
        const row = tabRow(space, tab, pane, own.length === 1);
        return [row, ...(pane.terminal ? helpersOf(pane.terminal, space.id) : [])];
      });
    });
    const rows = [...groups.filter(([row]) => row.pinned), ...groups.filter(([row]) => !row.pinned)].flat();
    const folded = collapsed.has(space.id);
    const tabIds = new Set(space.tabs.map((tab) => tab.id));
    const header = {
      kind: "space", id: space.id, name: space.name, active: space.active, collapsed: folded,
      status: folded ? worst(rows.map((row) => row.status)) : null,
      cwd: space.machine ? null : (panes.find((p) => tabIds.has(p.tab) && p.cwd)?.cwd ?? space.folder) || null,
    };
    return folded ? [header] : [header, ...rows];
  });
}
