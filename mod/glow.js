import { div, image } from "gpui-kit";
import { swing } from "./logic/motion.js";
import { ink } from "./palette.js";

// left, height above the figure's feet, period
const DUST = [[20, 60, 5200], [70, 170, 4300], [120, 100, 6100], [165, 210, 4800], [205, 80, 5600], [230, 190, 3900]];

/** Soft light and dust in the sidebar's lower half; pure decoration. */
export const glow = (room, figureBottom, now) => {
  const c = ink();
  return [
    ...room.lights.map(({ color, left, up, size, period }) =>
      image(`mods/lili/art/glow-${color}.png`).absolute().left(left).bottom(figureBottom + up).size(size)
        .opacity(swing(now, 0.15, 0.8, period))),
    ...(room.dust.length ? DUST : []).map(([left, up, period], i) =>
      div().absolute().left(left).bottom(figureBottom + up).size(3).rounded_full().bg(c[room.dust[i % room.dust.length]])
        .opacity(swing(now, 0, 0.8, period))),
  ];
};
