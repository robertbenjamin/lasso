// The layout's "work-stack" shows either "work" (tab bar and terminals) or "board-page"
// (bar() + the Inbox, inbox.js). Any navigation hides the page. This file: showing the page,
// its bar, and the pieces its rows share with the sidebar.

import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, panes, run, exec, shared, setShared, focused } from "herdr";
import { prLook, boardShown, leadPanes } from "./lib/shared.js";
import { context, duration } from "./work.js";

export const showBoard = (on) => {
  if (on === boardShown()) return;
  // Saved now, because a hidden board doesn't see tab changes.
  if (on) setShared("task.boardFrom", focused()?.tab ?? null);
  run("layout.select", { stack: "work-stack", child: on ? "board-page" : "work" });
};
export const toggleBoard = () => showBoard(!boardShown());

export function agentCounts(allPanes = panes()) {
  const count = (status) => allPanes.filter((p) => p.status === status).length;
  return { blocked: count("blocked"), working: count("working") };
}

export const waitingPrs = (prs, infos) => {
  const withTab = new Set(
    infos
      .flatMap((info) => [info.pr, ...(info.kidPrs ?? [])])
      .map((pr) => pr?.url)
      .filter(Boolean),
  );
  return prs.filter((pr) => !pr.merged && !withTab.has(pr.url));
};

export function summary() {
  const allPanes = panes();
  const { info, prs } = context(allPanes);
  const leads = leadPanes(allPanes);
  const tabs = spaces()
    .flatMap((s) => s.tabs)
    .filter((tab) => leads.has(tab.id));
  return {
    ...agentCounts(allPanes),
    total: tabs.length + waitingPrs(prs, [...info.values()]).length,
  };
}

// Async work from a click goes through that click's cx.
export const openUrl = (cx, url) =>
  cx.spawn(async () => {
    await exec("open", [url]).catch(() => null);
  });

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

export function header(t, view, id, label, color, count) {
  const open = !view.folded.has(id);
  return h_flex()
    .id(id)
    .px(10)
    .pt(14)
    .pb(4)
    .flex_none()
    .gap(6)
    .items_center()
    .text_size(11)
    .font_medium()
    .cursor_pointer()
    .on_click((_e, cx) => {
      if (open) view.folded.add(id);
      else view.folded.delete(id);
      cx.notify();
    })
    .child(div().text_color(color).child(label))
    .child(div().text_color(t.dim).child(String(count)))
    .child(div().flex_1())
    .when(!open, (el) =>
      el.child(
        svg("mods/workspace-chrome/chevron-right.svg").size(11).flex_none().text_color(t.dim),
      ),
    );
}

export function bar(t) {
  const fetched = shared("task.prs") ?? {};
  const { total } = summary();
  return h_flex()
    .size_full()
    .min_w(0)
    .px(10)
    .gap(3)
    .items_center()
    .bg(t.chrome)
    .border_b(1)
    .border_color(t.border)
    .child(
      h_flex()
        .h(29)
        .px(10)
        .gap(7)
        .rounded(7)
        .items_center()
        .flex_none()
        .text_size(12.8)
        .border(1)
        .border_color(t.border)
        .bg(t.raised)
        .text_color(t.foreground)
        .child(svg("mods/workspace-chrome/circle-check.svg").size(14).text_color(t.muted))
        .child("Work")
        .child(div().text_color(t.dim).child(String(total))),
    )
    .child(div().flex_1())
    .when(Boolean(fetched.error), (el) =>
      el.child(
        div()
          .min_w(0)
          .truncate()
          .px(8)
          .text_size(12)
          .text_color(t.blocked)
          .tooltip(fetched.error)
          .child("GitHub failed"),
      ),
    )
    .child(
      h_flex()
        .id("w-refresh")
        .h(26)
        .px(8)
        .gap(5)
        .flex_none()
        .items_center()
        .rounded(6)
        .text_size(12)
        .text_color(t.muted)
        .hover((s) => s.bg(t.hover))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .tooltip("Refresh PRs")
        .on_click(() => setShared("task.refreshPrs", Date.now()))
        .child(svg("mods/workspace-chrome/git-branch.svg").size(14))
        .child(fetched.at ? `PRs ${duration(Date.now() - fetched.at)} ago` : "PRs…"),
    );
}
