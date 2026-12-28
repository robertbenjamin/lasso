// Small controls the mods share: a button, a key chip, and opening a link.
import { svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { exec } from "herdr";
import { PAD, LINE, CONTROL, RADIUS_SM, TEXT, SMALL } from "./layout.js";
import { prLook } from "./colors.js";
import { bin } from "./config.js";

// Async work from a click goes through that click's cx.
// Slack and Linear links open in their own app (bin/lasso-open).
export const openUrl = (cx, url) =>
  cx.spawn(async () => {
    await exec(bin("lasso-open"), [url]).catch(() => null);
  });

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

// A link as a chip. Click: open it. No `url`: it only shows. `solid`: a stronger fill.
const linkChip = (t, { id, text, tip, url, fill, solid, struck, icons = [] }) =>
  h_flex()
    .id(id)
    .flex_none()
    .h(20)
    .px(7)
    .gap(3)
    .rounded(5)
    .items_center()
    .bg(fill ? fill.bg + (solid ? "e6" : "33") : t.raised)
    .text_size(11)
    .text_color(fill?.fg ?? t.muted)
    .tooltip(tip)
    .when(Boolean(url), (el) =>
      el
        .cursor_pointer()
        .hover((s) => s.bg(fill ? fill.bg + (solid ? "ff" : "66") : t.hover))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          openUrl(cx, url);
        }),
    )
    .when(Boolean(struck), (el) => el.line_through())
    .child(text)
    .children(icons.map((path) => svg(path).size(11).flex_none()));

// An open PR with no review decision has no symbol, a closed one a struck number.
const PR_ICON = {
  draft: "mods/tasks/circle-dashed.svg",
  "in review": "mods/workspace-chrome/clock.svg",
  changes: "mods/workspace-chrome/square-pen.svg",
  approved: "mods/workspace-chrome/check.svg",
  merged: "mods/tasks/git-merge.svg",
};
const CI_FAILED_ICON = "mods/workspace-chrome/x.svg";

// A PR as a chip in its status color, with its status as a symbol after the number.
export function prChip(t, pr) {
  const { state, ci, label, fill } = prLook(t, pr);
  return linkChip(t, {
    id: `pr-${pr.url}`,
    text: `#${pr.number}`,
    tip: `${pr.title} (${label})`,
    url: pr.url,
    fill,
    solid: pr.merged,
    struck: pr.closed,
    icons: [PR_ICON[state], ci === "failed" && CI_FAILED_ICON].filter(Boolean),
  });
}

// A Linear ticket as a chip: { key, url, title } (ticketOf in mods/tasks/work.js).
export const ticketChip = (t, { key, url, title }) =>
  linkChip(t, { id: `ticket-${key}`, text: key, tip: title ?? key, url });
