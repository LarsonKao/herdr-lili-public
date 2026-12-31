import { View, div } from "gpui-kit";
import { window as appWindow } from "herdr";
import { glow } from "./glow.js";
import { figure } from "./lili.js";
import { mark, moves } from "./marks.js";
import { Clock } from "./logic/motion.js";
import { rowHeight } from "./logic/tree.js";

// Every redraw is of the whole window. Native animations ask for about 30 a second, and
// drawing the list takes far longer than drawing what moves, so all that moves lives in
// two small views on one slow clock, slower still while you work in another window.
const TICK = 250;

/** What the sidebar last decided; the moving views only read it. No `look` or `room`: the packs are not read yet. */
export const stage = { look: null, room: null, rows: [], glowBottom: 0, figureBottom: 0, figure: 0, width: 0, scene: "idle", since: 0, beat: null };

/** Light, dust and the figure, behind the list. */
export const drawRoom = (now) => div().absolute().left(0).right(0).top(0).bottom(0).overflow_hidden()
  .children(stage.room ? glow(stage.room, stage.glowBottom, now) : [])
  .when(stage.look !== null && stage.figure > 0, (el) => el.child(figure(stage, now)));

/** The marks that move, over their rows; it scrolls with the list. */
export function drawMarks(now) {
  let top = 0;
  const marks = [];
  for (const row of stage.rows) {
    const height = rowHeight(row);
    if (moves(row.status)) marks.push(mark(row.status, now, stage.beat).absolute().right(10).top(top + (height - 20) / 2));
    top += height;
  }
  return div().absolute().top(0).right(0).w(32).h(top).children(marks);
}

class Room extends View {
  render() {
    return drawRoom(Date.now());
  }
}

class Marks extends View {
  render() {
    return drawMarks(Date.now());
  }
}

export function startMoving(cx) {
  const room = cx.new(Room), marks = cx.new(Marks);
  const clock = new Clock();
  cx.timer.every(TICK, (cx) => {
    const { visible = true, active = true } = appWindow() ?? {};
    const draw = clock.tick({ visible, active, moving: stage.rows.some((row) => moves(row.status)) });
    if (!draw) return;
    stage.beat = draw.beat;
    cx.notify(room);
    if (draw.marks) cx.notify(marks);
  });
  return { room, marks };
}
