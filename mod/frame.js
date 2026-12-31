import { PathBuilder, div } from "gpui-kit";
import { ink } from "./palette.js";

/** How far the light around a frame reaches. Leave this much room where something would cut it off. */
export const GLOW = 7;
// Herdr's shadows are only black, so the gold light is thin rings that fade, from the edge outward.
const FADE = ["3d", "2b", "1c", "11", "0a", "05"];
const DIAMOND = PathBuilder.fill().move_to("50%", "0%").line_to("100%", "50%").line_to("50%", "100%").line_to("0%", "50%").close().build();

const ring = (by, color) => div().absolute().left(-by).right(-by).top(-by).bottom(-by).border(1).border_color(color);

/** Puts `children` on `box` in the one frame everything here has. Place a wrapper around it, not `box` itself:
 * it becomes `relative`. Square on purpose: round corners do not cut gradients. */
export function frame(box, children, { diamonds = true } = {}) {
  const c = ink();
  const diamond = () => globalThis.window.paint_path(DIAMOND, c.frameEdge).absolute().size(9);
  return box.relative().bg(c.frame).border(1).border_color(c.frameEdge)
    .children(FADE.map((alpha, i) => ring(i + 2, c.frameEdge.slice(0, 7) + alpha)))
    .child(ring(-3, c.frameLine))
    .children(children)
    .when(diamonds, (el) => el.children([diamond().left(-5).top(-5), diamond().right(-5).top(-5), diamond().left(-5).bottom(-5), diamond().right(-5).bottom(-5)]));
}
