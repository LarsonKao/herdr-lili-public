import { PathBuilder, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { content } from "./content.js";
import { blink, swing } from "./logic/motion.js";
import { contextView } from "./logic/records.js";
import { ink } from "./palette.js";

const ART = "mods/lili/art/";
const BARS = [700, 540, 900, 620, 800];

/** Drawn by the moving views instead of the row. */
export const moves = (status) => status === "working" || status === "blocked";

/** An agent's status. Each has its own shape; only the one waiting for you blinks. */
export function mark(status, now = 0, beat = null) {
  const c = ink();
  const slot = h_flex().w(22).h(20).flex_none().items_center().justify_center();
  switch (status) {
    case "blocked":
      return slot.child(image(ART + "need.svg").size(20).opacity(blink(now, beat)));
    case "working":
      return slot.gap(2).children(BARS.map((period) =>
        div().w(2).h(swing(now, 3, 14, period)).rounded(1).bg(c.pink)));
    case "done":
      return slot.child(image(ART + "done.svg").size(19));
    case "idle":
      return slot.child(div().w(16).h(1.5).bg(c.flat));
    default:
      return slot;
  }
}

// Claude's icon is pixel art, 16 dots across: other sizes than whole screen pixels per dot
// make its legs and eyes uneven. Two each on this screen (scaled to 125%).
const DOTS = 16 * 2 / 1.25;

/** `size` is for ordinary icons; Claude's is wide and flat, and looks the same size at DOTS. */
/** A row's own mark: a moving one leaves its place empty. */
export const rowMark = (status) => mark(moves(status) ? null : status);

export function programIcon(program, size) {
  if (!program?.icon) return div().size(size).flex_none();
  if (/[\\/]claude\.svg$/.test(program.icon)) size = DOTS;
  return program.tint
    ? svg(program.icon).size(size).flex_none().text_color(ink().text)
    : image(program.icon).size(size).flex_none();
}

const SIZE = 36;
const RADIUS = 16.5;
const arcs = new Map();

// Clockwise from the top; `percent` of a full turn.
function arc(percent) {
  if (!arcs.has(percent)) {
    const path = PathBuilder.stroke(2.2);
    const steps = Math.max(2, Math.ceil(percent / 2));
    for (let i = 0; i <= steps; i++) {
      const angle = ((i / steps) * percent / 100 - 0.25) * 2 * Math.PI;
      const x = SIZE / 2 + RADIUS * Math.cos(angle), y = SIZE / 2 + RADIUS * Math.sin(angle);
      if (i) path.line_to(x, y);
      else path.move_to(x, y);
    }
    arcs.set(percent, path.build());
  }
  return arcs.get(percent);
}

export const contextColor = (context) => (contextView(context, content.settings.contextLimit).over ? ink().warn : ink().ring);

/** The program's icon, inside a ring that fills up with its context. */
export function ring(context, program) {
  const stroke = (percent, color) =>
    globalThis.window.paint_path(arc(percent), color).absolute().left(0).top(0).size(SIZE);
  return div().relative().size(SIZE).flex_none()
    .when(context !== null, (el) => el.child(stroke(100, ink().track)))
    .when(context > 0, (el) => el.child(stroke(Math.min(100, context), contextColor(context))))
    .child(h_flex().absolute().left(0).top(0).size(SIZE).items_center().justify_center().child(programIcon(program, 18)));
}
