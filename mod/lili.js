import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { run } from "herdr";
import { frame } from "./frame.js";
import { SAY, figureWidth } from "./logic/height.js";
import { MOTION, frameAt, swing } from "./logic/motion.js";
import { Quiet } from "./logic/quiet.js";
import { word } from "./logic/words.js";
import { ink } from "./palette.js";

const QUIET = "lili.quiet";

/** Whoever was chosen, behind her speech box: `{look, scene, since, figure, figureBottom, width}`,
 * `figure` being the height above it and `width` the sidebar's. */
export function figure({ look, scene, since, figure: height, figureBottom, width: sidebar }, now) {
  const picture = frameAt(look.motion[scene] ?? MOTION[scene], now - since);
  const width = figureWidth(height, sidebar);
  const pictures = [1, 2, 3].map((n) => image(`${look.art}/${scene}-${n}.png`)
    .absolute().left(0).top(0).w(width).h(width * 1.5).opacity(n === picture ? 1 : 0));
  // Centered, whatever the sidebar's width.
  return h_flex().absolute().left(0).right(0).bottom(figureBottom).h(height + SAY).overflow_hidden().justify_center().items_start()
    .child(div().relative().w(width).h(height + SAY).flex_none()
      .child(div().absolute().left(0).top(swing(now, 0, 6, 4500)).w(width).h(width * 1.5).children(pictures)));
}

/** Her speech box and what clicking her does. What she says is decided elsewhere. */
export class LiliView {
  constructor() {
    this.quiet = new Quiet(localStorage.getItem(QUIET) === "true");
  }

  keep(cx) {
    localStorage.setItem(QUIET, String(this.quiet.on));
    cx.notify();
  }

  open(cx) {
    this.quiet.open();
    this.keep(cx);
  }

  /** The figure herself: takes you to what she is on about, or gets her talking again. */
  touch({ pane }, height) {
    return div().id("lili-touch").absolute().left(40).right(40).h(height).cursor_pointer()
      .on_click((_e, cx) => (pane ? run("pane.focus", { pane }) : this.open(cx)));
  }

  say(mood, look) {
    const { text, pane } = mood;
    const c = ink();
    const box = v_flex().id("lili-say").size_full().justify_center().px(8).text_size(13.5).line_height("18px").text_color(c.text)
      .when(Boolean(pane), (el) => el.cursor_pointer().tooltip(word("say.go")).on_click(() => run("pane.focus", { pane })));
    return div().absolute().left(8).right(8).bottom(4).h(SAY - 4).child(frame(box, [
      div().pr(12).child(text),
      h_flex().id("lili-close").absolute().right(4).top(4).size(16).items_center().justify_center().rounded(3)
        .text_color(c.dim).hover((s) => s.bg(c.hover).text_color(c.text)).cursor_pointer().tooltip(word("say.close", { name: look.name }))
        .on_click((_e, cx) => { cx.stop_propagation(); this.quiet.close(mood); this.keep(cx); })
        .child(svg("mods/workspace-chrome/x.svg").size(10))], { diamonds: false }));
  }

  /** Gets her talking again when there is no room for her to be clicked. */
  recall(look) {
    const c = ink();
    return h_flex().id("lili-recall").size(24).flex_none().items_center().justify_center().rounded(4)
      .border(1).border_color(c.gold).text_size(12).text_color(c.gold).cursor_pointer().tooltip(word("say.recall", { name: look.name }))
      .hover((s) => s.bg(c.hover)).on_click((_e, cx) => this.open(cx)).child(look.short);
  }

  /** Opens the picker. */
  looks(open) {
    const c = ink();
    return h_flex().id("lili-looks").size(24).flex_none().items_center().justify_center().rounded(4).bg(c.panel)
      .border(1).border_color(c.line).text_color(c.gold).cursor_pointer().tooltip(word("looks.open"))
      .hover((s) => s.bg(c.hover).border_color(c.gold)).on_click((_e, cx) => { cx.stop_propagation(); open(); })
      .child(svg("mods/lili/art/looks.svg").size(14));
  }
}
