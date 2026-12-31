import { Background, PathBuilder, div } from "gpui-kit";
import { ink } from "./palette.js";

/** A path as large as what it is put on, for painting gradients. */
const WHOLE = PathBuilder.fill().move_to("0%", "0%").line_to("100%", "0%").line_to("100%", "100%").line_to("0%", "100%").close().build();

/**
 * A bar that fills up: a dark slot with a thin frame, one smooth gradient, bright at its tip.
 * Every meter has the same gradient; `mark` puts a white pointer at that percent, `tick` a plain gold line.
 */
export function meter(percent, { height = 8, mark = null, tick = null } = {}) {
  const c = ink();
  const from = c.meterFrom, to = c.meterTo;
  const used = Math.min(100, Math.max(0, percent)), inner = height - 2;
  return div().relative().h(height)
    .child(div().absolute().left(0).top(0).size_full().rounded(2).bg(c.slot).border(1).border_color(to.slice(0, 7) + "59").overflow_hidden()
      .when(used > 0, (el) => el.child(div().absolute().left(0).top(0).h(inner).w(`${used}%`)
        .child(globalThis.window.paint_path(WHOLE, Background.linear_gradient(90, from, to)).absolute().left(0).top(0).size_full())
        .child(div().absolute().left(0).right(0).top(0).h(1).bg(c.sheen))
        .child(div().absolute().right(0).top(0).w(2).h(inner).bg(c.tip)))))
    .when(tick !== null, (el) => el.child(div().absolute().left(`${tick}%`).top(-3).w(2).h(height + 6).ml(-1).bg(c.tick)))
    .when(mark !== null, (el) => el.child(div().absolute().left(`${mark}%`).top(-4).w(5).h(height + 7).ml(-2.5)
      .child(div().absolute().left(0).top(0).size(5).rounded_full().bg(c.mark))
      .child(div().absolute().left(1.75).top(3).w(1.5).h(height + 4).bg(c.mark))));
}
