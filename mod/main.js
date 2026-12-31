import { View, div } from "gpui-kit";
import { checking, props } from "herdr";
import { card } from "./card.js";
import { content, loaded } from "./content.js";
import { LiliView, figure } from "./lili.js";
import { meter } from "./meter.js";
import { Looks } from "./looks.js";
import { drawMarks, drawRoom } from "./moving.js";
import { PaneHead } from "./pane.js";
import { Side, Top } from "./side.js";
import { Toast } from "./toast.js";

// What only shows up later, for `herdr-app check` to try.
const SAMPLE = { pane: "p", program: null, name: "tab", title: "title", status: "idle", since: 0, context: 60, record: { model: "m", effort: "high" },
  activity: "Reading", shells: 1, jobs: ["Dev server"] };
const PACK = { id: "a", own: true, name: "a", short: "a", about: "a", lines: { idle: ["a"] }, motion: {}, outfits: [{ id: "a", name: "a", art: "x", face: "x.png" }],
  image: "x.png", size: [3, 2], lights: [{ color: "gold", left: 0, up: 0, size: 9, period: 9 }], dust: ["gold"] };
const PACKS = { list: [PACK], broken: [{ id: "b", own: true, name: "b", problems: [{ code: "missing", n: 1, files: ["x"] }] }] };
const LOOK = { name: "a", short: "a", art: "x", motion: {} };
const PARTS = { top: Top, side: Side, pane: PaneHead, toast: Toast, looks: Looks };

// The layout names this mod for its notifications too; those come with a title and without a part.
const partOf = (given) => given?.part ?? (given?.title === undefined ? null : "toast");

export default class Lili extends View {
  init(_props, cx) {
    if (checking()) content.catalog = { characters: PACKS, backgrounds: PACKS };
    const Part = PARTS[partOf(props())];
    this.parts = Part ? [new Part()] : checking() ? [...Object.values(PARTS).map((P) => new P()), { render: () => drawRoom(0) }, { render: () => drawMarks(0) },
      { render: () => Object.assign(new Looks(), { tab: "backgrounds" }).render() }, { render: () => new LiliView().say({ text: "a", pane: "p", key: "idle" }, LOOK) }, { render: () => figure({ look: LOOK, scene: "idle", since: 0, figure: 200, figureBottom: 0, width: 248 }, 0) },
      { render: () => meter(60, { mark: 40 }) },
      { render: () => card(SAMPLE, { cwd: "D:\\x", branch: "main" }, { now: 1, copiedAt: 0, copy() {}, talk: { said: "a", replied: "<b>", full: { said: "a", replied: "<b>" } } }) }] : [];
    if (checking()) return;
    if (!content.ready) cx.spawn(async (cx) => { await loaded(); cx.notify(); });
    for (const part of this.parts) part.start?.(cx);
  }

  render(cx) {
    if (!content.ready && !checking()) return div().size_full(); // a few ms, rather than a flash of other colors
    return this.parts.length === 1 ? this.parts[0].render(cx) : div().size_full().children(this.parts.map((part) => part.render(cx)));
  }
}
