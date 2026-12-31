import { div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, run } from "herdr";
import { GLOW, frame } from "./frame.js";
import { ink } from "./palette.js";

/** A notification, as Herdr hands it over: `{title, body, level, icon, action, fitHeight, overlay}`, all but the last optional.
 * Herdr decides when, where, how large (338 by 70) and how long, and cuts off what sticks out. */
export class Toast {
  render() {
    const given = props() ?? {};
    try {
      return this.framed(given);
    } catch {
      return this.base(given).p(12).text_size(13).child(String(given.title ?? "")).child(String(given.body ?? ""));
    }
  }

  // `fitHeight`: Herdr lets this one grow with its text, so all of it shows.
  base({ action, overlay, fitHeight }) {
    return v_flex().id("toast").w_full().cursor_pointer()
      .when(Boolean(fitHeight), (el) => el.min_h(70)).when(!fitHeight, (el) => el.h_full())
      .on_click(() => { if (action?.name) run(action.name, action.args ?? {}); closeOverlay(overlay); });
  }

  framed(given) {
    const { title, body, level, icon, fitHeight } = given;
    const c = ink();
    const line = (text) => (fitHeight ? div().child(String(text)) : div().truncate().child(String(text).split("\n", 1)[0]));
    const words = v_flex().flex_1().min_w(0)
      .child(line(title ?? "").text_size(13).line_height("19px").font_semibold().text_color(c.fresh))
      .when(Boolean(body), (el) => el.child(line(body).text_size(12).line_height("17px").text_color(c.soft)));
    return this.base(given).p(GLOW).bg(c.frame)
      .child(frame(h_flex().w_full().flex_1().px(12).py(4).gap(10).items_center(), [
        div().w(2).h(32).flex_none().bg(level === "error" ? c.red : c.gold),
        icon && image(icon).size(18).flex_none(), words].filter(Boolean), { diamonds: false }));
  }
}
