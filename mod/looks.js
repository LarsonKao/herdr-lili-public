import { div, image, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props } from "herdr";
import { Follower, choose, content, current } from "./content.js";
import { GLOW, frame } from "./frame.js";
import { problemText, word } from "./logic/words.js";
import { ink } from "./palette.js";

export const SIZE = { width: 760, height: 860 };
const GAP = 14, INNER = SIZE.width - 2 * (GLOW + 1 + GAP) - 10; // 10: the scrollbar's
const TABS = { characters: { columns: 3, height: 300 }, backgrounds: { columns: 2, height: 220 } };

/** The picker. A click changes the sidebar and the window at once, and it stays open. */
export class Looks {
  constructor() {
    this.tab = "characters";
    this.note = null; // the key of what went wrong with the last click
  }

  // Not the sidebar's reading: installing again without a change gives a new overlay its own copy of `content`.
  start(cx) {
    new Follower().start(cx);
  }

  choose(choice, cx) {
    cx.spawn(async (cx) => { this.note = await choose(choice); cx.notify(); });
  }

  header() {
    const c = ink();
    const tab = (name) => h_flex().id(`tab-${name}`).h_full().px(24).items_center().text_size(15).cursor_pointer()
      .border_b(2).border_color(this.tab === name ? c.violet : c.frame).text_color(this.tab === name ? c.gold : c.dim).hover((s) => s.bg(c.hover))
      .on_click((_e, cx) => { this.tab = name; cx.notify(); }).child(`${word(`looks.${name}`)} ${content.catalog[name].list.length}`);
    return h_flex().h(46).flex_none().pr(10).items_center().border_b(1).border_color(c.rule).children(Object.keys(TABS).map(tab))
      .child(div().flex_1().px(12).truncate().text_size(12).text_color(c.warn).child(this.note ? word(this.note) : ""))
      .child(h_flex().id("looks-close").size(28).items_center().justify_center().rounded(4).text_color(c.dim).cursor_pointer().tooltip(word("looks.close"))
        .hover((s) => s.bg(c.hover).text_color(c.text)).on_click(() => closeOverlay(props().overlay)).child(svg("mods/workspace-chrome/x.svg").size(14)));
  }

  /** One pack: its picture, name and line. `choice` is null for one that cannot be chosen. */
  cell(key, width, { picture, name, own, about, current, choice, more }) {
    const c = ink(), { height } = TABS[this.tab];
    return v_flex().w(width).flex_none().border(1).border_color(current ? c.violet : c.border).bg(c.quote).when(!choice, (el) => el.opacity(0.5))
      .child(div().id(`pick-${key}`).relative().w_full().h(height).overflow_hidden().bg(c.slot)
        .when(Boolean(choice), (el) => el.cursor_pointer().hover((s) => s.bg(c.hover)).on_click((_e, cx) => this.choose(choice, cx)))
        .when(Boolean(picture), (el) => el.child(picture))
        .when(current, (el) => el.child(div().absolute().left(0).top(0).px(7).bg(c.violet).text_size(11).font_bold().text_color(c.frame).child(word("looks.current")))))
      .child(v_flex().p(8).gap(4)
        .child(h_flex().gap(6).items_center().child(div().min_w(0).truncate().text_size(14).text_color(c.fresh).child(name))
          .when(own, (el) => el.child(div().flex_none().text_size(11).text_color(c.dim).child(word("looks.own")))))
        .child(div().text_size(12).line_height("17px").text_color(choice ? c.dim : c.warn).child(about))
        .when(Boolean(more), (el) => el.child(more)));
  }

  character(pack, width, look) {
    const c = ink(), current = pack.id === look?.id;
    const worn = pack.outfits.find(({ id }) => id === (current ? look.outfit : content.settings.outfits[pack.id])) ?? pack.outfits[0];
    const outfit = ({ id, name, face }) => h_flex().id(`outfit-${pack.id}-${id}`).flex_none().gap(5).pr(7).items_center().border(1).cursor_pointer()
      .border_color(id === worn.id ? c.violet : c.border).when(id === worn.id, (el) => el.bg(c.selected)).hover((s) => s.border_color(c.gold))
      .on_click((_e, cx) => this.choose({ character: pack.id, outfit: id }, cx))
      .child(div().relative().size(26).overflow_hidden().child(image(face).absolute().left(-3).top(0).w(32).h(48))).child(div().text_size(11.5).text_color(c.soft).child(name));
    return this.cell(pack.id, width, { name: pack.name, own: pack.own, about: pack.about, current, choice: { character: pack.id, outfit: worn.id },
      picture: image(worn.face).absolute().left(0).top(0).w(width - 2).h((width - 2) * 1.5),
      more: h_flex().flex_wrap().gap(5).mt(2).children(pack.outfits.map(outfit)) });
  }

  background(pack, width, room) {
    // As tall as its shape makes it, cut at the top: the light is at the bottom left. Not a PNG: its shape is not known.
    const [w, h] = pack.size ?? [16, 10], { height } = TABS.backgrounds, tall = Math.max(height, ((width - 2) * h) / w);
    return this.cell(pack.id, width, { name: pack.name, own: pack.own, about: pack.about, current: pack.id === room?.id, choice: { background: pack.id },
      picture: image(pack.image).absolute().left(0).bottom(0).w((tall * w) / h).h(tall) });
  }

  render() {
    const { list, broken } = content.catalog[this.tab], { columns } = TABS[this.tab];
    const width = Math.floor((INNER - GAP * (columns - 1)) / columns);
    const { look, room } = current();
    const cells = [...list.map((pack) => (this.tab === "characters" ? this.character(pack, width, look) : this.background(pack, width, room))),
      ...broken.map(({ id, name, own, problems }) => this.cell(`broken-${own}-${id}`, width, { name: name === id ? id : `${name} · ${id}`, own, about: problems.map(problemText).join("；"), choice: null }))];
    return div().id("looks").relative().size_full().p(GLOW).child(frame(v_flex().size_full(), [this.header(),
      div().id(`looks-${this.tab}`).flex_1().min_h(0).p(GAP).overflow_y_scrollbar().child(h_flex().flex_wrap().items_start().gap(GAP).children(cells))]));
  }
}
