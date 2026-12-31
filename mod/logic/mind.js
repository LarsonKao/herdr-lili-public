import { DEFAULTS } from "./settings.js";
import { word } from "./words.js";

const MINUTE = 60 * 1000;
const REMINDER = MINUTE;
const WINDOWS = ["fiveHour", "week"];
// These come and go under one key, so each return is a new occasion.
const RETURNING = new Set(["context", "work", "idle"]);

export function span(ms) {
  const minutes = Math.max(1, Math.floor(ms / MINUTE));
  return minutes < 60 ? word("time.minutes", { n: minutes }) : word("time.hours", { n: Math.floor(minutes / 60) });
}

export function callName(agent, agents) {
  const shared = agents.some((other) => other.address !== agent.address && other.tab === agent.tab);
  return shared ? word("say.tabIn", { space: agent.space, tab: agent.tab }) : agent.tab;
}

const NAME_WIDTH = 12.5; // in full-width characters; more would push some sentences past three lines
const wide = (text) => [...text].reduce((sum, ch) => sum + (ch > "\u2000" ? 1 : 0.55), 0);

/** The name as she says it: cut at the end when too long, since the space comes first and tells more. */
export function shorten(name) {
  if (wide(name) <= NAME_WIDTH) return name;
  const kept = [...name];
  while (wide(kept) > NAME_WIDTH - 2) kept.pop(); // the dots, and some slack: one long word wraps badly
  return `${kept.join("").trimEnd()}…`;
}

/** Decides what she says: one thing at a time, the most urgent first. */
export class Mind {
  constructor() {
    this.over = new Map(); // address -> was its last known context over the limit
    this.reminded = { fiveHour: null, week: null }; // win -> the resets already mentioned
    this.reminders = []; // { key, category, until, address | win }
    this.spoken = {}; // category -> { key, count }
    this.shown = null;
  }

  /** `closed`: keys of news already closed by hand; the most urgent of the rest comes first. `lines`: how whoever is chosen puts it. `limits`: from where on context and usage are worth a word. */
  update({ agents, usage, now, closed = new Set(), lines, limits = DEFAULTS }) {
    this.lines = lines;
    this.limits = limits;
    this.watchContext(agents, now);
    this.watchUsage(usage, now);
    this.reminders = this.reminders.filter((r) => now < r.until && this.stillTrue(r, agents, usage));

    const news = this.news(agents, usage, now);
    for (const key of closed) if (!news.some((item) => item.key === key)) closed.delete(key);
    const item = news.find(({ key }) => !closed.has(key)) ?? news[0];
    if (item) return this.say(item.scene, item.key, item.category, item.pane, item.values);

    const working = agents.filter((a) => a.status === "working").length;
    return working ? this.say("work", "work", "work", null, { n: working }) : this.say("idle", "idle", "idle", null, {});
  }

  /** Everything worth telling, the most urgent first. */
  news(agents, usage, now) {
    const since = (agent) => agent.since ?? now;
    const name = (agent) => shorten(callName(agent, agents));
    const longest = (status) => agents.filter((a) => a.status === status).sort((a, b) => since(a) - since(b));
    return [
      ...longest("blocked").map((a) => ({ scene: "need", key: `need:${a.address}:${a.since}`, category: "need", pane: a.pane,
        values: { name: name(a), t: span(now - since(a)) } })),
      ...longest("done").map((a) => ({ scene: "done", key: `done:${a.address}:${a.since}`, category: "done", pane: a.pane, values: { name: name(a) } })),
      ...this.reminders.map(({ key, category, address, win }) => {
        if (category === "context") {
          const agent = agents.find((a) => a.address === address);
          return { scene: "need", key, category, pane: agent.pane, values: { name: name(agent), n: agent.context } };
        }
        const { used, resetsAt } = usage[win];
        return { scene: "need", key, category, pane: null, values: { win: word(`usage.${win}`), n: Math.round(used), t: span(resetsAt - now) } };
      }),
    ];
  }

  // Only a crossing seen from below counts: what was already over when Herdr opened stays quiet.
  watchContext(agents, now) {
    const present = new Set(agents.map((a) => a.address));
    for (const address of this.over.keys()) if (!present.has(address)) this.over.delete(address);
    for (const { address, context } of agents) {
      if (context === null) continue;
      const over = context >= this.limits.contextLimit;
      if (over && this.over.get(address) === false)
        this.reminders.push({ key: `context:${address}`, category: "context", address, until: now + REMINDER });
      this.over.set(address, over);
    }
  }

  watchUsage(usage, now) {
    for (const win of WINDOWS) {
      const view = usage[win];
      if (view?.state !== "ok") continue;
      const over = view.used >= this.limits.usageLimit;
      const first = this.reminded[win] === null;
      this.reminded[win] ??= new Set();
      if (!over || this.reminded[win].has(view.resetsAt)) continue;
      this.reminded[win].add(view.resetsAt);
      if (!first) this.reminders.push({ key: `usage:${win}:${view.resetsAt}`, category: "usage", win, until: now + REMINDER });
    }
  }

  stillTrue(reminder, agents, usage) {
    if (reminder.category === "context")
      return (agents.find((a) => a.address === reminder.address)?.context ?? 0) >= this.limits.contextLimit;
    const view = usage[reminder.win];
    return view?.state === "ok" && view.used >= this.limits.usageLimit;
  }

  say(scene, key, category, pane, values) {
    const last = this.spoken[category];
    if (!last) this.spoken[category] = { key, count: 0 };
    else if (key !== last.key || (key !== this.shown && RETURNING.has(category)))
      this.spoken[category] = { key, count: last.count + 1 };
    this.shown = key;
    const lines = this.lines[category];
    const line = lines[this.spoken[category].count % lines.length];
    return { scene, key, text: line.replace(/\{(\w+)\}/g, (_, word) => String(values[word])), pane };
  }
}
