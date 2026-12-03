// New work jobs (shared "newwork.jobs"): mods/new-work queues one, mods/lasso-data runs it and
// sets its `dir` (the new work's folder) or its `error`. Spaces and Agents each draw a row for it.
import { shared, setShared } from "herdr";

export const newWorkJobs = () => shared("newwork.jobs") ?? [];

export const dismissJob = (id) =>
  setShared(
    "newwork.jobs",
    newWorkJobs().filter((job) => job.id !== id),
  );

export const jobStatus = (job) =>
  job.error
    ? "failed"
    : job.repo && job.repo !== "auto"
      ? `${job.repo} · starting…`
      : "finding repo…";

export const jobTip = (job) =>
  `${job.error} The "New work failed" space has the details. Click to dismiss.`;

// Whether `cwd` is in the job's new folder: its agent has arrived.
export const inJob = (job, cwd) =>
  Boolean(job.dir && cwd && (cwd === job.dir || cwd.startsWith(`${job.dir}/`)));
