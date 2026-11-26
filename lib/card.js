// Cards, as the Context panel and the Work inbox draw them. Two edges, one rhythm: titles,
// section headers and cards share the outer edge (EDGE); everything in a card sits PAD inside
// it, on all four sides. Text lines are LINE high and rows are ROW high (LINE plus 4 above
// and below), so a card's text is PAD from each border.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { exec } from "herdr";
import { GAP, PAD, LINE, ROW, CONTROL, RADIUS, RADIUS_SM, TEXT, SMALL } from "./layout.js";

export const AIR = (ROW - LINE) / 2, // above and below a row's 20 px line
  HOVER = 6, // how far a row's hover reaches past its text, into the card's padding
  SLOT = 14; // a dot, logo or chevron in front of a row's text
export const BREAK = Symbol("group"); // in a card's rows: a hairline, then a new group

// Async work from a click goes through that click's cx.
export const openUrl = (cx, url) =>
  cx.spawn(async () => {
    await exec("open", [url]).catch(() => null);
  });

export function cardKit(t) {
  const dot = (color, size = 8) =>
    div()
      .size(size)
      .rounded(size / 2)
      .flex_none()
      .bg(color ?? t.dim);
  const slot = (child) => div().w(SLOT).flex_none().flex().justify_center().child(child);
  return {
    t,
    dot,
    slot,
    mark: (color) => slot(dot(color)),
    chevron: (open) =>
      slot(
        svg(`mods/files/chevron-${open ? "down" : "right"}.svg`)
          .size(12)
          .text_color(t.dim),
      ),
    // Right-side text is short and says the state, so it keeps its width: the title gives way.
    small: (text, color = t.dim) =>
      div().flex_none().text_size(SMALL).text_color(color).child(text),
    fill: (child, color) =>
      div()
        .flex_auto()
        .min_w(0)
        .truncate()
        .when(Boolean(color), (el) => el.text_color(color))
        .child(child),
    idTitle: (id, title) =>
      h_flex()
        .flex_auto()
        .min_w(0)
        .gap(6)
        .child(div().flex_none().text_color(t.muted).child(id))
        .child(
          div()
            .min_w(0)
            .truncate()
            .child(title ?? ""),
        ),
    // A row in a card. Its hover reaches HOVER past the text on both sides, so text stays put.
    row: (id, url, onClick) =>
      h_flex()
        .id(id)
        .h(ROW)
        .flex_none()
        .mx(-HOVER)
        .px(HOVER)
        .gap(GAP)
        .items_center()
        .rounded(RADIUS_SM)
        .when(Boolean(url || onClick), (el) =>
          el
            .cursor_pointer()
            .hover((s) => s.bg(t.hover))
            .on_click(
              onClick ??
                ((_e, cx) => {
                  cx.stop_propagation();
                  openUrl(cx, url);
                }),
            ),
        ),
    // Wrapped text: 20 px lines, with a row's air below.
    text: (child) => div().pb(AIR).line_height(1.5).child(child),
  };
}

// A card: groups of rows, split by hairlines that run edge to edge. With `opens`, the first
// group is one link: it lights up to the card's edges and opens that url.
export function card(ui, id, rows, opens = null) {
  const groups = [[]];
  for (const row of rows.filter(Boolean))
    if (row !== BREAK) groups.at(-1).push(row);
    else if (groups.at(-1).length) groups.push([]);
  return v_flex()
    .id(id)
    .flex_none()
    .rounded(RADIUS)
    .border_1()
    .border_color(ui.t.border)
    .bg(ui.t.surface)
    .children(
      groups
        .filter((group) => group.length)
        .map((group, i) =>
          v_flex()
            .id(`${id}-group-${i}`)
            .px(PAD)
            .py(PAD - AIR)
            .children(group)
            .when(i > 0, (el) => el.border_t(1).border_color(ui.t.border))
            .when(i === 0 && Boolean(opens), (el) =>
              el
                // 1 px inside the card's border, so it nests.
                .when(groups.length > 1, (g) => g.rounded_t(RADIUS - 1))
                .when(groups.length === 1, (g) => g.rounded(RADIUS - 1))
                .cursor_pointer()
                .hover((s) => s.bg(ui.t.hover))
                .on_click((_e, cx) => openUrl(cx, opens)),
            ),
        ),
    );
}

// A source: its header (logo and name) on the outer edge, then its cards.
export function section(ui, id, { icon, name, meta, onClick, cards, opens = [] }) {
  return v_flex()
    .id(id)
    .flex_none()
    .gap(GAP)
    .child(
      h_flex()
        .id(`${id}-head`)
        .gap(GAP)
        .items_center()
        .text_size(SMALL)
        .text_color(ui.t.dim)
        .when(Boolean(onClick), (el) =>
          el
            .cursor_pointer()
            .hover((s) => s.text_color(ui.t.foreground))
            .on_click(onClick),
        )
        .child(icon)
        .child(ui.fill(name))
        .when(Boolean(meta), (el) => el.child(ui.small(meta))),
    )
    .children(cards.map((rows, i) => card(ui, `${id}-card-${i}`, rows, opens[i])));
}

// A button of CONTROL height: one solid one per dialog or card, the rest raised.
export const button = (t, id, label, primary = false) =>
  h_flex()
    .id(id)
    .h(CONTROL)
    .px(PAD)
    .flex_none()
    .items_center()
    .rounded(RADIUS_SM)
    .border_1()
    .border_color(primary ? t.solid : t.input)
    .bg(primary ? t.solid : t.raised)
    .text_color(primary ? t.solid_foreground : t.foreground)
    .text_size(TEXT)
    .font_medium()
    .child(label);

// A key as a chip: a word, or an icon so ⌘ and ↵ don't fall back to odd font glyphs.
export const keyChip = (t, key) =>
  h_flex()
    .h(LINE)
    .min_w(LINE)
    .px(typeof key === "string" ? 6 : 0)
    .flex_none()
    .justify_center()
    .items_center()
    .rounded(RADIUS_SM)
    .border_1()
    .border_color(t.border)
    .text_size(SMALL)
    .text_color(t.muted)
    .child(key);
