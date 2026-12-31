/** Between `from` and `to` and back every `period` ms. */
export const swing = (now, from, to, period) => from + ((to - from) * (1 - Math.cos((2 * Math.PI * now) / period))) / 2;

const RESTING = 4; // ticks per redraw while another window is in front

/** Says at each tick whether to redraw. Null: not now. */
export class Clock {
  constructor() {
    this.ticks = 0;
    this.moved = false;
  }

  /** `moving`: some row's mark moves. `marks`: draw them, also once after the last one stops. */
  tick({ visible, active, moving }) {
    if (!visible) return null;
    this.ticks++;
    if (!active && this.ticks % RESTING) return null;
    const marks = moving || this.moved;
    this.moved = moving;
    return { marks, beat: active ? null : this.ticks / RESTING };
  }
}

/** The opacity of what waits for you. At rest, redraws are too far apart to swing: it alternates. */
export const blink = (now, beat) => (beat === null ? swing(now, 0.25, 1, 1000) : beat % 2 ? 1 : 0.5);

/** Which picture, for how many ms, in each pose: small movements, a blink or a change of face. A pack may bring its own. */
export const MOTION = {
  need: [[1, 3600], [2, 200], [1, 900]],
  work: [[1, 2600], [3, 200], [1, 1200]],
  done: [[1, 3000], [3, 500]],
  idle: [[3, 4200], [1, 600], [2, 1200]],
};

/** Which picture of `[[picture, ms], ...]` shows `elapsed` ms in; starts over at the end. */
export function frameAt(sequence, elapsed) {
  let left = elapsed % sequence.reduce((sum, [, ms]) => sum + ms, 0);
  for (const [picture, ms] of sequence) {
    if (left < ms) return picture;
    left -= ms;
  }
  return sequence[0][0];
}
