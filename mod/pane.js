import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { home, panes, props, run, settings, terminals } from "herdr";
import { activity } from "./logic/tree.js";
import { word } from "./logic/words.js";
import { programIcon } from "./marks.js";
import { ink } from "./palette.js";

const shortFolder = (cwd) => (cwd?.toLowerCase().startsWith(home().toLowerCase()) ? "~" + cwd.slice(home().length) : cwd ?? "");

/** The row above a terminal: where you are. The sidebar tells about the agent. */
export class PaneHead {
  constructor() {
    this.pane = props()?.pane;
    this.width = 0;
    this.hovered = false;
  }

  info() {
    return panes().find((p) => p.pane === this.pane);
  }

  button(name, icon, label, command, args = {}) {
    const c = ink();
    return h_flex().id(`${name}-${this.pane}`).size(22).flex_none().items_center().justify_center().rounded(4)
      .text_color(c.soft).hover((s) => s.bg(c.hover).text_color(c.text)).cursor_pointer().tooltip(label)
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_click((_e, cx) => { cx.stop_propagation(); run(command, { pane: this.pane, ...args }); })
      .child(svg(`mods/pane/${icon}.svg`).size(14));
  }

  buttons(zoomed) {
    return [
      this.button("right", "split-right", word("pane.right"), "pane.split", { direction: "right" }),
      this.button("down", "split-down", word("pane.down"), "pane.split", { direction: "down" }),
      this.button("zoom", zoomed ? "unzoom" : "zoom", zoomed ? word("pane.unzoom") : word("pane.zoom"), "pane.zoom"),
      this.button("close", "close", word("pane.close"), "pane.close"),
    ];
  }

  render() {
    const c = ink();
    const pane = this.info();
    const root = h_flex().id("pane-head").size_full().px(14).gap(10).items_center().text_size(13.5)
      .border_b(1).border_color(c.line)
      .on_size_change((size, cx) => { this.width = size.width / settings().zoom; cx.notify(); });
    if (!pane) return root;
    const { shells } = activity(terminals().find((t) => t.address === pane.terminal));
    return root
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane: this.pane }))
      .child(programIcon(pane.program, 14))
      .child(div().flex_none().max_w(220).truncate().font_medium().text_color(pane.focused ? c.text : c.soft)
        .child(pane.name || pane.program?.name || pane.title))
      .child(div().flex_1().min_w(0).truncate().text_color(c.dim).child(this.width >= 540 ? shortFolder(pane.cwd) : ""))
      .when(this.hovered, (el) => el.children(this.buttons(pane.zoomed)))
      .when(!this.hovered && shells > 0, (el) => el.child(div().flex_none().text_color(c.pink).child(`>_ ${shells}`)))
      .when(pane.zoomed && !this.hovered, (el) => el.child(this.button("zoom", "unzoom", word("pane.unzoom"), "pane.zoom")));
  }
}
