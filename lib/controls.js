// Small controls the mods share: a button, a key chip, and opening a link.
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

// A PR as a chip in its status color. Click: open it.
export function prChip(t, pr) {
  const { label, fill } = prLook(t, pr);
  return h_flex()
    .id(`pr-${pr.url}`)
    .flex_none()
    .h(20)
    .px(7)
    .rounded(5)
    .items_center()
    .bg(fill ? fill.bg + (pr.merged ? "e6" : "33") : t.raised)
    .text_size(11)
    .text_color(fill?.fg ?? t.muted)
    .cursor_pointer()
    .hover((s) => s.bg(fill ? fill.bg + (pr.merged ? "ff" : "66") : t.hover))
    .tooltip(`${pr.title} (${label})`)
    .on_click((_e, cx) => {
      cx.stop_propagation();
      openUrl(cx, pr.url);
    })
    .child(`#${pr.number}`);
}
