// The sidebar's fixed heights, in px at zoom 1. `total` includes the title row above the list.
export const TOP = 42;
export const USAGE = 102;
export const SAY = 72;
export const FIG_MAX = 300;
export const FIG_MIN = 200;
const LIST_MIN = 420; // about ten rows; the rest scrolls

/** Her picture is 2:3, with a little air at its sides. Its lower third goes behind the speech box. */
export const figureWidth = (height, sidebar) => Math.round(Math.min(sidebar * 1.04, height * 1.05));

/** The figure keeps her place and the list scrolls; in a low window she shrinks, then only talks (unless `quiet`), then leaves. */
export function allot(total, rowsHeight, quiet) {
  const room = Math.max(0, total - TOP - USAGE);
  const free = room - Math.min(rowsHeight, LIST_MIN);
  if (free < SAY || (quiet && free < SAY + FIG_MIN)) return { mode: "none", list: room, figure: 0 };
  if (free < SAY + FIG_MIN) return { mode: "say", list: room - SAY, figure: 0 };
  const figure = Math.min(FIG_MAX, free - SAY);
  return { mode: figure === FIG_MAX ? "full" : "small", list: room - SAY - figure, figure };
}
