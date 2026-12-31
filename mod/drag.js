import { run, spaces } from "herdr";
import { dropAt, landing } from "./logic/move.js";
import { rowId } from "./rows.js";

const same = (a, b) => Boolean(a && b) && a.kind === b.kind && rowId(a) === rowId(b);

/** Moving a row by hand: press, drag over the list, let go. Rows are new objects on every draw. */
export class Drag {
  constructor() {
    this.from = null;
    this.over = null;
    this.line = null;
    this.after = false;
  }

  grab(row) {
    this.from = this.over = row.kind === "helper" ? null : row;
  }

  move(row, cx) {
    if (!this.from || same(this.over, row)) return;
    this.over = row;
    cx.notify();
  }

  drop(row, cx) {
    const target = dropAt(spaces(), this.from, row);
    if (target) run(target.command, target.args);
    this.cancel(cx);
  }

  cancel(cx) {
    if (!this.from) return;
    this.from = this.over = null;
    cx.notify();
  }

  /** Finds this draw's row for the landing line. */
  place(rows) {
    const target = dropAt(spaces(), this.from, this.over);
    this.after = target?.after ?? false;
    this.line = target ? landing(rows, this.from, this.over, this.after) : null;
  }

  lifted(row) {
    return this.line !== null && same(row, this.from);
  }
}
