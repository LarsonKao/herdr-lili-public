const number = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const string = (v) => (typeof v === "string" && v !== "" ? v : null);

// `at` is when the number last changed: an idle agent keeps sending its old ones. 0 is unknown.
function usageWindow(v, now, previous, key) {
  const before = previous?.[key];
  const used = number(v?.used_percentage);
  const resetsAt = number(v?.resets_at);
  if (used === null || resetsAt === null) return null;
  const same = before?.used === used && before.resetsAt === resetsAt * 1000;
  return { used, resetsAt: resetsAt * 1000, at: same ? (before.at ?? 0) : previous ? now : 0 };
}

/** Claude Code's status line input, reduced to the numbers the sidebar shows. `previous` is this terminal's last record. */
export function toRecord(input, terminal, now, previous = null) {
  return {
    v: 1,
    terminal,
    at: now,
    context: number(input?.context_window?.used_percentage),
    model: string(input?.model?.display_name),
    effort: string(input?.effort?.level),
    cost: number(input?.cost?.total_cost_usd),
    transcript: string(input?.transcript_path), // where the conversation is, not what it says
    fiveHour: usageWindow(input?.rate_limits?.five_hour, now, previous, "fiveHour"),
    week: usageWindow(input?.rate_limits?.seven_day, now, previous, "week"),
  };
}
