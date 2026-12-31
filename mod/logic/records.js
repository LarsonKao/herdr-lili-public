export const FIVE_HOURS = 5 * 60 * 60 * 1000;
export const WEEK = 7 * 24 * 60 * 60 * 1000;

export function parseRecord(text) {
  try {
    const record = JSON.parse(text);
    return record?.v === 1 ? record : null;
  } catch {
    return null;
  }
}

/** Only Claude Code writes records, so one left behind says nothing about another agent. */
export const recordOf = (agent, record) => (agent?.app === "claude-code" ? (record ?? null) : null);

export function contextOf(agent, record) {
  const context = recordOf(agent, record)?.context;
  return context > 0 ? Math.round(context) : null; // 0 is a conversation that has not started
}

/** A context meter: how full, where its mark goes, and whether that is too full. */
export const contextView = (context, limit) => ({ used: context ?? 0, tick: limit, over: context !== null && context >= limit });

// Within one period the number only goes up, so without times the fullest is the latest.
const newer = (a, b) => (a.at ?? 0) - (b.at ?? 0) || a.resetsAt - b.resetsAt || a.used - b.used;

/** The limits belong to the account, so the number that changed last, in any terminal, counts. */
export function latestUsage(records) {
  const all = [...records];
  const newest = (key) => {
    let best = null;
    for (const { [key]: win } of all) if (win && (!best || newer(win, best) > 0)) best = win;
    return best;
  };
  return { fiveHour: newest("fiveHour"), week: newest("week") };
}

export function usageView(win, now, spanMs) {
  if (!win) return { used: 0, elapsed: 0, state: "none" };
  if (win.resetsAt <= now) return { used: 0, elapsed: 0, state: "reset" };
  const elapsed = 100 - ((win.resetsAt - now) / spanMs) * 100;
  return { used: win.used, elapsed: Math.min(100, Math.max(0, elapsed)), state: "ok" };
}
