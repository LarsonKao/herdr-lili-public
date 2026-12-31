import { div, svg } from "gpui-kit";
import { HoverCard, h_flex, v_flex } from "gpui-base";
import { openOverlay, run } from "herdr";
import { card } from "./card.js";
import { rowHeight } from "./logic/tree.js";
import { word } from "./logic/words.js";
import { programIcon, ring, rowMark } from "./marks.js";
import { ink } from "./palette.js";

export const rowId = (row) => row.id ?? row.pane ?? row.terminal;

function smallButton(id, icon, label, action) {
  const c = ink();
  return h_flex().id(id).size(18).flex_none().items_center().justify_center().rounded(4)
    .text_color(c.soft).hover((s) => s.bg(c.hover).text_color(c.text)).cursor_pointer().tooltip(label)
    .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
    .child(svg(`mods/workspace-chrome/${icon}.svg`).size(12));
}

/**
 * One row of the list. `ctx`: `now`, `hovered` and `carded` (rowIds), `hover(row, over, cx)`, `toggle(space, cx)`, `drag` (see Drag),
 * `git` (folder -> {ahead, behind}), `talk` (terminal -> {said, replied, full}),
 * `copy(text, cx)`, `copiedAt`, `panes` (pane id -> PaneInfo).
 */
export function drawRow(row, ctx) {
  switch (row.kind) {
    case "space": return spaceRow(row, ctx);
    case "helper": return helperRow(row, ctx);
    default: return tabRow(row, ctx);
  }
}

function base(row, ctx) {
  const id = rowId(row);
  const { drag } = ctx;
  return h_flex().id(`row-${id}`).relative().w_full().h(rowHeight(row)).flex_none().items_center().cursor_pointer()
    .hover((s) => s.bg(ink().hover))
    .on_hover((over, cx) => ctx.hover(row, over, cx))
    .when(drag.lifted(row), (el) => el.opacity(0.5))
    .when(drag.line === row, (el) => el.child(div().absolute().left(0).right(0).h(2).bg(ink().gold)
      .when(drag.after, (line) => line.bottom(0)).when(!drag.after, (line) => line.top(0))))
    .on_mouse_down("left", () => drag.grab(row))
    .on_mouse_move((_e, cx) => drag.move(row, cx))
    .on_mouse_up("left", (_e, cx) => drag.drop(row, cx));
}

function spaceRow(row, ctx) {
  const c = ink();
  const git = ctx.git.get(row.cwd);
  const drift = [git?.ahead && `↑${git.ahead}`, git?.behind && `↓${git.behind}`].filter(Boolean).join(" ");
  return base(row, ctx).px(4).gap(4)
    .on_click(() => run("space.select", { id: row.id }))
    .on_mouse_down("right", () => openOverlay({ mod: "sheet-side", kind: "popup", width: 216, height: 260, props: { menu: "space", space: row.id } }))
    .child(h_flex().id(`fold-${row.id}`).w(22).h(24).rounded(4).hover((s) => s.bg(c.hover)).flex_none().items_center().justify_center().tooltip(row.collapsed ? word("row.unfold") : word("row.fold"))
      .on_click((_e, cx) => { cx.stop_propagation(); ctx.toggle(row.id, cx); })
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .child(svg(`mods/workspace-chrome/chevron-${row.collapsed ? "right" : "down"}.svg`).size(14).text_color(c.gold)))
    .child(div().flex_none().max_w(160).truncate().text_size(14).font_semibold().text_color(c.gold).child(row.name))
    .child(div().flex_1().mx(4).h(1).bg(c.line))
    .when(ctx.hovered === row.id, (el) => el.child(smallButton(`new-${row.id}`, "plus", word("row.new"), () => {
      run("space.select", { id: row.id });
      openOverlay({ mod: "new-menu", kind: "popup", width: 250, height: 512 });
    })))
    .when(drift !== "", (el) => el.child(div().flex_none().text_size(12).text_color(c.dim).child(drift)))
    .when(row.collapsed && row.status !== null, (el) => el.child(rowMark(row.status)));
}

function tabRow(row, ctx) {
  const c = ink();
  const waiting = row.status === "blocked";
  const unseen = row.status === "done";
  const hovered = ctx.hovered === row.pane;
  const quiet = !row.active && (row.status === "idle" || row.status === null);
  const line = base(row, ctx).pl(row.active || waiting || unseen ? 5 : 8).pr(4).gap(8)
    // Only the tab you are in has a filled row; the others say it with a line and a mark.
    .when(row.active, (el) => el.bg(c.selected).border_l(3).border_color(c.violet))
    .when(unseen, (el) => el.border_l(3).border_color(row.active ? c.violet : c.gold))
    .when(waiting, (el) => el.border_l(3).border_color(row.active ? c.violet : c.red))
    .on_click(() => run("pane.focus", { pane: row.pane }))
    .on_mouse_down("right", () => openOverlay({ mod: "menu", kind: "popup", width: 200, props: { tab: "tab", target: { id: row.tab, space: row.space } } }))
    .child(ring(row.context, row.program))
    .child(v_flex().flex_1().min_w(0)
      .child(h_flex().gap(5).items_center()
        .child(div().min_w(0).truncate().text_size(14.5).line_height("20px").text_color(unseen ? c.fresh : quiet ? c.soft : c.text).when(unseen, (el) => el.font_bold()).child(row.name))
        .when(row.pinned, (el) => el.child(svg("mods/workspace-chrome/pin.svg").size(10).flex_none().text_color(c.gold)))
        .when(row.shells > 0, (el) => el.child(div().flex_none().px(3).rounded(2).border(1).border_color(c.border)
          .text_size(10.5).line_height("13px").text_color(c.pink).child(`>_${row.shells}`))))
      .child(div().truncate().text_size(10.5).line_height("15px").text_color(unseen ? c.text : c.dim).child(row.title)))
    .when(hovered && row.terminal !== null, (el) => el.child(smallButton(`pin-${row.pane}`, row.pinned ? "pin-off" : "pin",
      row.pinned ? word("row.unpin") : word("row.pin"), () => run("terminal.pin", { terminal: row.terminal, pinned: !row.pinned }))))
    .child(rowMark(row.status));
  return HoverCard.new(`card-${row.pane}`).open_delay(500).anchor("left_center").trigger(line)
    .content(ctx.carded === row.pane ? card(row, ctx.panes.get(row.pane), { ...ctx, talk: row.record && ctx.talk.get(row.terminal) }) : div());
}

function helperRow(row, ctx) {
  const c = ink();
  return base(row, ctx).pl(16 + 14 * row.depth).pr(4).gap(6)
    .on_click(() => run("terminal.peek", { terminal: row.terminal }))
    .child(div().w(6).h(10).mt(-6).flex_none().border_l(1).border_b(1).border_color(c.flat))
    .child(programIcon(row.program, 12))
    .child(div().flex_1().min_w(0).truncate().text_size(13).text_color(c.soft).child(row.name))
    .child(rowMark(row.status));
}
