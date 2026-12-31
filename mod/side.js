import { div, svg } from "gpui-kit";
import { HoverCard, ScrollHandle, h_flex, v_flex } from "gpui-base";
import { agents, focused, nextCommand, openOverlay, panes, run, setAgentOrder, settings, spaces, terminals, window as appWindow } from "herdr";
import { panel } from "./card.js";
import { Follower, content, current } from "./content.js";
import { Drag } from "./drag.js";
import { Feed } from "./feed.js";
import { LiliView } from "./lili.js";
import { SAY, TOP, USAGE, allot } from "./logic/height.js";
import { Mind, span } from "./logic/mind.js";
import { FIVE_HOURS, WEEK, contextOf, contextView, recordOf, usageView } from "./logic/records.js";
import { buildRows, rowHeight } from "./logic/tree.js";
import { word } from "./logic/words.js";
import { SIZE } from "./looks.js";
import { meter } from "./meter.js";
import { stage, startMoving } from "./moving.js";
import { ink } from "./palette.js";
import { drawRow, rowId } from "./rows.js";

const COLLAPSED = "collapsed";

/** The title row: also the place to drag the window by. */
export class Top {
  button(icon, label, command) {
    const c = ink();
    return h_flex().id(`top-${icon}`).size(26).flex_none().items_center().justify_center().rounded(5)
      .text_color(c.soft).hover((s) => s.bg(c.hover).text_color(c.text)).cursor_pointer().tooltip(label)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click(() => run(command))
      .child(svg(`mods/workspace-chrome/${icon}.svg`).size(14));
  }

  render() {
    const c = ink();
    return h_flex().size_full().pl(12).pr(6).gap(2).items_center().border_b(1).border_color(c.line)
      .child(div().flex_1().text_size(15).font_bold().text_color(c.gold).child("HERDR"))
      .child(this.button("search", word("top.search"), "app.palette"))
      .child(this.button("plus", word("top.new"), "space.new"))
      .child(this.button("settings", word("top.settings"), "app.settings"));
  }
}

function readCollapsed() {
  try {
    const ids = JSON.parse(localStorage.getItem(COLLAPSED) ?? "[]");
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

/** The list, the figure and the usage bars, over the shared background. */
export class Side {
  constructor() {
    this.height = 0;
    this.width = 0;
    this.hovered = null;
    this.carded = null; // the row whose card is built: stays while the pointer is on the card
    this.collapsed = readCollapsed();
    this.scroll = ScrollHandle.new();
    this.revealed = null;
    this.moving = null; // the views of what moves; none during `herdr-app check`
    this.copiedAt = 0;
    this.drag = new Drag();
    this.mind = new Mind();
    this.lili = new LiliView();
    this.feed = new Feed({
      terminals: () => agents().map((a) => a.address),
      folders: () => new Set(this.rows().filter((row) => row.kind === "space" && !row.collapsed && row.cwd).map((row) => row.cwd)),
    });
  }

  start(cx) {
    this.feed.start(cx, (cx) => cx.notify());
    this.moving = startMoving(cx);
    new Follower().start(cx);
    // "lili.looks", from the command palette.
    cx.spawn(async (cx) => { for (;;) if ((await nextCommand()) === "looks") this.openLooks(); });
    // Waiting times and resets move on by themselves.
    cx.timer.every(30000, (cx) => { if (appWindow()?.visible !== false) cx.notify(); });
  }

  openLooks() {
    // No taller than the window: its tabs and its close button are at the top.
    openOverlay({ mod: "lili", props: { part: "looks" }, kind: "dialog", frame: "none", ...SIZE, height: Math.min(SIZE.height, this.height + TOP) });
  }

  rows() {
    return buildRows({ spaces: spaces(), panes: panes(), agents: agents(), terminals: terminals(),
      records: this.feed.records, collapsed: this.collapsed });
  }

  toggle(space, cx) {
    if (!this.collapsed.delete(space)) this.collapsed.add(space);
    localStorage.setItem(COLLAPSED, JSON.stringify([...this.collapsed]));
    cx.notify();
  }

  hover(row, over, cx) {
    const id = rowId(row);
    if (over) {
      this.hovered = this.carded = id;
      // Not for every row the pointer only crosses; still before the card opens.
      if (row.kind === "tab" && row.record) cx.timer.after(200, (cx) => { if (this.hovered === id) this.feed.askTalk(row.terminal, cx); });
    }
    else if (this.hovered === id) this.hovered = null;
    cx.notify();
  }

  copy(text, cx) {
    cx.write_to_clipboard(text);
    this.copiedAt = Date.now();
    cx.notify();
    cx.timer.after(1600, (cx) => cx.notify());
  }

  // Follows the tab you go to, not every redraw: scrolling away by hand stays put.
  reveal(rows, height) {
    if (height <= 0) return; // not laid out yet: it would scroll everything above away
    const at = rows.findIndex((row) => row.kind === "tab" && row.active);
    const key = at < 0 ? null : `${rowId(rows[at])} ${at} ${height}`;
    if (key !== null && key !== this.revealed) this.scroll.scroll_to_item(at);
    this.revealed = key;
  }

  mood(usage, now, lines) {
    return this.mind.update({
      now, usage, lines, limits: content.settings, closed: this.lili.quiet.closed,
      agents: agents().map((a) => ({ address: a.address, pane: a.pane, space: a.space_name, tab: a.tab_name,
        status: a.status, since: a.since, context: contextOf(a, this.feed.records.get(a.address)) })),
    });
  }

  usage(now) {
    const view = (win, length) => win && { ...usageView(win, now, length), resetsAt: win.resetsAt };
    return { fiveHour: view(this.feed.usage.fiveHour, FIVE_HOURS), week: view(this.feed.usage.week, WEEK) };
  }

  /** The agent you are in: its model, and how full its context is. */
  current() {
    const c = ink();
    const agent = agents().find((a) => a.address === focused()?.terminal);
    const kept = this.feed.records.get(agent?.address);
    const record = recordOf(agent, kept), context = contextOf(agent, kept);
    const full = contextView(context, content.settings.contextLimit);
    const line = (label) => h_flex().h(20).gap(8).items_center().text_size(13)
      .child(div().w(50).flex_none().text_color(c.soft).child(label));
    return [
      line(word("card.model")).child(h_flex().flex_1().min_w(0).gap(6)
        .child(div().min_w(0).truncate().text_color(record?.model ? c.text : c.dim).child(record?.model ?? "—"))
        .when(Boolean(record?.effort), (el) => el.child(div().flex_none().text_color(c.gold).child(record.effort)))),
      line(word("card.context")).child(div().flex_1().child(meter(full.used, full)))
        .child(h_flex().w(44).flex_none().justify_end().text_color(full.over ? c.warn : c.text).child(context === null ? "—" : `${context}%`)),
    ];
  }

  bar(label, view) {
    const c = ink();
    const state = view?.state ?? "none";
    return h_flex().h(20).gap(8).items_center().text_size(13)
      .child(div().w(50).flex_none().text_color(c.soft).child(label))
      .child(div().flex_1().child(state === "ok" ? meter(view.used, { mark: view.elapsed }) : meter(0)))
      .child(h_flex().w(44).flex_none().justify_end().text_color(c.text)
        .child({ ok: `${Math.round(view?.used ?? 0)}%`, reset: word("usage.reset"), none: "—" }[state]));
  }

  /** `buttons`: what stands beside the bars when there is no room for her. */
  bars(usage, now, buttons) {
    const c = ink();
    const resets = (view) => {
      if (view?.state === "reset") return word("usage.resetLong");
      if (view?.state !== "ok") return word("usage.none");
      const at = new Date(view.resetsAt), two = (n) => String(n).padStart(2, "0");
      return word("usage.resets", { t: span(view.resetsAt - now), date: `${at.getMonth() + 1}/${at.getDate()} ${two(at.getHours())}:${two(at.getMinutes())}` });
    };
    const fact = (label, value) => h_flex().gap(8).child(div().w(50).flex_none().text_color(c.dim).child(label)).child(div().text_color(c.text).child(value));
    const bars = v_flex().id("usage").flex_1().min_w(0).gap(2)
      .children(this.current())
      .child(this.bar(word("usage.fiveHour"), usage.fiveHour))
      .child(this.bar(word("usage.week"), usage.week));
    const card = panel(300, [fact(word("usage.fiveHour"), resets(usage.fiveHour)), fact(word("usage.week"), resets(usage.week)),
      this.feed.account && fact(word("usage.account"), this.feed.account)].filter(Boolean));
    return h_flex().absolute().left(0).right(0).bottom(0).h(USAGE).px(10).gap(8).items_center()
      .bg(c.panel).border_t(1).border_color(c.line)
      .child(div().flex_1().min_w(0).child(HoverCard.new("usage-card").open_delay(300).anchor("bottom_left").trigger(bars).content(card)))
      .when(buttons.length > 0, (el) => el.child(v_flex().flex_none().gap(6).children(buttons)));
  }

  render() {
    const now = Date.now();
    const rows = this.rows();
    setAgentOrder(rows.filter((row) => row.kind === "tab" && row.status !== null).map((row) => row.terminal));
    const usage = this.usage(now);
    const { look, room: place } = current();
    // Nobody yet: her place stays empty, so nothing jumps when she comes.
    const mood = look ? this.mood(usage, now, look.lines) : { scene: "idle", key: "idle", pane: null, text: "" };
    const hears = look !== null && this.lili.quiet.hears(mood);
    const room = allot(this.height + TOP, rows.reduce((sum, row) => sum + rowHeight(row), 0), !hears);
    this.reveal(rows, room.list);
    this.drag.place(rows);
    const ctx = {
      now, drag: this.drag, hovered: this.hovered, carded: this.carded, git: this.feed.git, panes: new Map(panes().map((p) => [p.pane, p])),
      talk: this.feed.talk, copiedAt: this.copiedAt, copy: (text, cx) => this.copy(text, cx), hover: (row, over, cx) => this.hover(row, over, cx), toggle: (id, cx) => this.toggle(id, cx),
    };
    const looks = () => this.lili.looks(() => this.openLooks());
    if (mood.scene !== stage.scene) Object.assign(stage, { scene: mood.scene, since: now });
    Object.assign(stage, { look, room: place, rows, glowBottom: USAGE + SAY, figureBottom: USAGE, figure: room.figure, width: this.width });
    return div().id("side").relative().size_full().overflow_hidden()
      .on_size_change((size, cx) => { this.height = size.height / settings().zoom; this.width = size.width / settings().zoom; cx.notify(); })
      // Let go outside the list, or outside the window.
      .on_window_mouse_move((e, cx) => { if (e.pressed_button !== "left") this.drag.cancel(cx); })
      .when(this.moving !== null, (el) => el.child(this.moving.room))
      .when(room.figure > 0, (el) => el.child(this.lili.touch(mood, room.figure + SAY).bottom(USAGE))
        .child(looks().absolute().right(8).bottom(USAGE + SAY + room.figure - 30)))
      .when(hears && room.mode !== "none", (el) => el.child(this.lili.say(mood, look).bottom(USAGE + 4)))
      .child(v_flex().id("list").absolute().left(0).right(0).top(0).h(room.list).px(6)
        .overflow_y_scrollbar().mode("hover").track_scroll(this.scroll)
        .children(rows.map((row) => drawRow(row, ctx)))
        .when(this.moving !== null, (el) => el.child(this.moving.marks)))
      .child(this.bars(usage, now, room.figure > 0 ? [] : [look && this.lili.quiet.on && this.lili.recall(look), looks()].filter(Boolean)));
  }
}
