import { div, svg } from "gpui-kit";
import { TextView, h_flex, v_flex } from "gpui-base";
import { content } from "./content.js";
import { frame } from "./frame.js";
import { span } from "./logic/mind.js";
import { contextView } from "./logic/records.js";
import { word } from "./logic/words.js";
import { ring } from "./marks.js";
import { meter } from "./meter.js";
import { ink } from "./palette.js";

const JOBS = 6;
const COPIED = 1500; // ms the note stays

/** What a hover card is drawn on. Its margin holds the light, and keeps it a step away from the list. */
export function panel(width, children) {
  return div().pl(8).pr(16).pt(8).pb(16).child(frame(div().w(width),
    [v_flex().relative().p(14).gap(8).text_size(13).line_height("19px").text_color(ink().text).children(children)]));
}

/**
 * Everything about one tab. `desk`: `now`, `talk` ({said, replied, full} or nothing),
 * `copy(text, cx)` and `copiedAt`.
 */
export function card(row, pane, { now, talk, copy, copiedAt }) {
  const c = ink();
  const { record } = row;
  // Text you can select; letting go copies it, as in the terminals.
  const text = (name, value) => TextView.html(`card-${row.pane}-${name}`, `<span>${escaped(value)}</span>`).selectable(true)
    .on_selection_change((selection, cx) => { if (selection) copy(selection.text, cx); });
  const copyButton = (name, value) => h_flex().id(`copy-${row.pane}-${name}`).size(20).flex_none().items_center().justify_center().rounded(4)
    .text_color(c.dim).hover((s) => s.bg(c.hover).text_color(c.gold)).cursor_pointer().tooltip(word("card.copy"))
    .on_click((_e, cx) => { cx.stop_propagation(); copy(value, cx); })
    .child(svg("mods/lili/art/copy.svg").size(13));
  const chip = (label, color) => div().flex_none().px(7).rounded(3).bg(color + "26").border(1).border_color(color + "80").text_size(12).text_color(color).child(label);

  const color = { blocked: c.red, working: c.pink, done: c.gold, idle: c.soft }[row.status];
  const header = h_flex().gap(10).items_center()
    .child(ring(row.context, row.program))
    .child(v_flex().flex_1().min_w(0)
      .child(div().text_size(15).line_height("21px").font_bold().text_color(c.fresh).child(text("title", row.title)))
      .child(h_flex().gap(6).items_center().text_size(12).text_color(c.soft).child(row.name)))
    .child(now - copiedAt < COPIED ? chip(word("card.copied"), c.violet)
      : color ? chip([word(`status.${row.status}`), row.since && span(now - row.since)].filter(Boolean).join(" · "), color) : div());

  const fact = (label, ...content) => h_flex().gap(10).items_start()
    .child(div().w(54).flex_none().text_color(c.dim).child(label)).children(content);
  const value = (name, shown) => div().flex_1().min_w(0).child(text(name, shown));
  const jobs = row.jobs.slice(0, JOBS);
  if (row.jobs.length > JOBS) jobs.push(word("card.more", { n: row.jobs.length - JOBS }));
  const full = contextView(row.context, content.settings.contextLimit);
  const facts = [
    row.context !== null && fact(word("card.context"), h_flex().flex_1().h(19).gap(10).items_center()
      .child(div().flex_1().child(meter(full.used, full)))
      .child(div().flex_none().text_color(full.over ? c.warn : c.text).child(`${row.context}%`))),
    record?.model && fact(word("card.model"), h_flex().flex_1().gap(8).child(record.model).when(Boolean(record.effort), (el) => el.child(div().text_color(c.gold).child(record.effort)))),
    pane?.cwd && fact(word("card.folder"), value("cwd", pane.cwd), copyButton("cwd", pane.cwd)),
    pane?.branch && fact(word("card.branch"), value("branch", pane.branch), copyButton("branch", pane.branch)),
    row.activity && fact(word("card.doing"), value("doing", row.activity)),
    row.shells > 0 && fact(word("card.jobs"), v_flex().flex_1().min_w(0).gap(2)
      .children(jobs.length ? jobs.map((job, i) => text(`job${i}`, job)) : [word("card.count", { n: row.shells })])),
  ].filter(Boolean);

  const quote = (name, label, tint) => v_flex().relative().pl(12).pr(6).py(6).gap(2).bg(c.quote).border(1).border_color(c.quoteEdge)
    .child(div().absolute().left(-1).top(-1).bottom(-1).w(2).bg(tint))
    .child(h_flex().items_center().child(div().flex_1().text_size(12).text_color(tint).child(label)).child(copyButton(name, talk.full[name])))
    .child(div().pr(4).child(text(name, talk[name])));
  return panel(390, [header, div().w_full().h(1).bg(c.rule), ...facts,
    talk?.said && quote("said", word("card.said"), c.violet), talk?.replied && quote("replied", word("card.replied"), c.gold)].filter(Boolean));
}

const escaped = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
