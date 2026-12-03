// New work that is still starting: a row at the top of the list until its agent shows. The
// agent then takes the row's place, and slides from there to its group (motion.js).
import { div } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  AGENT_ROW,
  fadeText,
  solid,
  newWorkJobs,
  dismissJob,
  jobStatus,
  jobTip,
  inJob,
} from "./lib/shared.js";
import { statusIcon } from "./look.js";

const cwdOf = (view, agent) => view.paneOf?.get(agent.address)?.cwd;

// The jobs whose agent the list doesn't show yet, as list parts.
export function startingRows(view, t, list, collapsed) {
  return newWorkJobs()
    .filter((job) => !list.some((agent) => inJob(job, cwdOf(view, agent))))
    .map((job) => ({ key: `job:${job.id}`, el: startingRow(view, t, job, collapsed) }));
}

// A new agent → the Starting row it takes over: that row's job is done in the agent's folder.
export function handoffs(view, list, shown) {
  const was = view.motion?.was ?? new Map(),
    from = new Map();
  for (const job of newWorkJobs()) {
    const key = `job:${job.id}`;
    if (!job.dir || shown.has(key) || !was.has(key)) continue;
    const agent = list.find((a) => !was.has(a.address) && inJob(job, cwdOf(view, a)));
    if (agent) from.set(agent.address, key);
  }
  return from;
}

function startingRow(view, t, job, collapsed) {
  const failed = Boolean(job.error),
    id = `job-${job.id}`;
  const mark = statusIcon(t, id, failed ? "blocked" : "working", false, null, null, view.redrawIn);
  const row = h_flex()
    .id(id)
    .h(AGENT_ROW)
    .flex_none()
    .items_center()
    .rounded(8)
    .when(failed, (el) =>
      el
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_click(() => dismissJob(job.id)),
    )
    .tooltip(failed ? jobTip(job) : `${job.label}: ${jobStatus(job)}`);
  if (collapsed) return row.mx(8).justify_center().child(mark);
  return row
    .px(8)
    .gap(9)
    .child(mark)
    .child(
      div()
        .flex_1()
        .min_w(0)
        .text_color(t.muted)
        .child(fadeText(job.label, solid(t.chrome, t.chrome), id, view)),
    )
    .child(
      div()
        .flex_none()
        .text_size(11.5)
        .text_color(failed ? t.blocked : t.dim)
        .child(jobStatus(job)),
    );
}
